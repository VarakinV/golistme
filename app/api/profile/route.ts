import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { getAuthContext } from '@/lib/auth/workspace';
import { verifyPassword } from '@/lib/utils/password';
import { deleteFromS3 } from '@/lib/utils/s3';
import {
  createEmailVerificationToken,
  sendEmailChangeVerificationEmail,
} from '@/lib/auth/email-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const optionalUrl = z.preprocess(
  (value) => (value === '' || value == null ? null : value),
  z.string().trim().url().nullable().optional()
);

const schema = z.object({
  section: z.enum(['personal', 'branding', 'social']).optional(),
  firstName: z.string().trim().min(1).max(80),
  lastName: z.string().trim().min(1).max(80),
  email: z.string().trim().email(),
  currentPassword: z.string().optional(),
  phone: z.preprocess(
    (value) => (value === '' || value == null ? null : value),
    z.string().trim().max(40).nullable().optional()
  ),
  companyName: z.preprocess(
    (value) => (value === '' || value == null ? null : value),
    z.string().trim().max(160).nullable().optional()
  ),
  websiteUrl: optionalUrl,
  headshot: optionalUrl,
  companyLogo: optionalUrl,
  facebookUrl: optionalUrl,
  linkedinUrl: optionalUrl,
  instagramUrl: optionalUrl,
  youtubeUrl: optionalUrl,
  twitterUrl: optionalUrl,
  pinterestUrl: optionalUrl,
  vimeoUrl: optionalUrl,
  tiktokUrl: optionalUrl,
});

const workspaceSelect = {
  id: true,
  slug: true,
  name: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  headshot: true,
  companyName: true,
  companyLogo: true,
  websiteUrl: true,
  facebookUrl: true,
  linkedinUrl: true,
  instagramUrl: true,
  youtubeUrl: true,
  twitterUrl: true,
  pinterestUrl: true,
  vimeoUrl: true,
  tiktokUrl: true,
} as const;

function serializeUser(user: any) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl ?? null,
    emailVerified: user.emailVerified,
    pendingEmail: user.pendingEmail ?? null,
  };
}

export async function GET() {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [user, workspace] = await Promise.all([
    prisma.user.findUnique({
      where: { id: ctx.userId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        emailVerified: true,
        pendingEmail: true,
      },
    }),
    prisma.realtorWorkspace.findFirst({
      where: { ownerUserId: ctx.userId },
      select: workspaceSelect,
    }),
  ]);

  if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });
  return NextResponse.json({
    user: serializeUser(user),
    workspace,
    pendingEmail: user.pendingEmail ?? null,
  });
}

export async function PUT(request: NextRequest) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid profile fields', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const section = data.section ?? 'all';
    const affectsPersonal = section === 'all' || section === 'personal';
    const affectsBranding = section === 'all' || section === 'branding';
    const affectsSocial = section === 'all' || section === 'social';

    const newEmail = data.email.toLowerCase();

    const [user, workspace] = await Promise.all([
      prisma.user.findUnique({ where: { id: ctx.userId } }),
      prisma.realtorWorkspace.findFirst({
        where: { ownerUserId: ctx.userId },
        select: workspaceSelect,
      }),
    ]);

    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const pendingEmail = user.pendingEmail
      ? user.pendingEmail.toLowerCase()
      : null;
    const shouldRequestChange =
      affectsPersonal && newEmail !== user.email && newEmail !== pendingEmail;
    const shouldCancelPending =
      affectsPersonal && newEmail === user.email && Boolean(pendingEmail);
    const nextPendingEmail = shouldRequestChange
      ? newEmail
      : shouldCancelPending
        ? null
        : pendingEmail;

    if (shouldRequestChange) {
      if (!data.currentPassword) {
        return NextResponse.json(
          { error: 'Enter your current password to change your email address.' },
          { status: 400 }
        );
      }
      const valid = await verifyPassword(data.currentPassword, user.password);
      if (!valid) {
        return NextResponse.json(
          { error: 'The current password is incorrect.' },
          { status: 400 }
        );
      }
      const existing = await prisma.user.findFirst({
        where: { email: newEmail, NOT: { id: user.id } },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json(
          { error: 'That email address is already used by another account.' },
          { status: 409 }
        );
      }
    }

    if (
      affectsPersonal &&
      workspace?.headshot &&
      workspace.headshot !== data.headshot
    ) {
      await deleteFromS3(workspace.headshot);
    }
    if (
      affectsBranding &&
      workspace?.companyLogo &&
      workspace.companyLogo !== data.companyLogo
    ) {
      await deleteFromS3(workspace.companyLogo);
    }

    const displayName = `${data.firstName} ${data.lastName}`.trim();
    const workspaceName = data.companyName || displayName;

    const result = await prisma.$transaction(async (tx) => {
      const userData: Record<string, unknown> = {};
      if (affectsPersonal) {
        userData.name = displayName;
        userData.pendingEmail = nextPendingEmail;
        userData.avatarUrl = data.headshot ?? null;
      }

      const updatedUser = Object.keys(userData).length
        ? await tx.user.update({ where: { id: user.id }, data: userData })
        : user;

      let updatedWorkspace = workspace;
      if (workspace) {
        const workspaceData: Record<string, unknown> = {};
        const profileData: Record<string, unknown> = {};

        if (affectsPersonal) {
          workspaceData.firstName = data.firstName;
          workspaceData.lastName = data.lastName;
          workspaceData.email = user.email;
          workspaceData.phone = data.phone ?? null;
          workspaceData.headshot = data.headshot ?? null;
          profileData.firstName = data.firstName;
          profileData.lastName = data.lastName;
          profileData.email = user.email;
          profileData.phone = data.phone ?? null;
          profileData.headshot = data.headshot ?? null;
        }
        if (affectsBranding) {
          workspaceData.name = workspaceName;
          workspaceData.companyName = data.companyName ?? null;
          workspaceData.websiteUrl = data.websiteUrl ?? null;
          workspaceData.companyLogo = data.companyLogo ?? null;
          profileData.companyName = data.companyName ?? null;
          profileData.websiteUrl = data.websiteUrl ?? null;
          profileData.companyLogo = data.companyLogo ?? null;
        }
        if (affectsSocial) {
          workspaceData.facebookUrl = data.facebookUrl ?? null;
          workspaceData.linkedinUrl = data.linkedinUrl ?? null;
          workspaceData.instagramUrl = data.instagramUrl ?? null;
          workspaceData.youtubeUrl = data.youtubeUrl ?? null;
          workspaceData.twitterUrl = data.twitterUrl ?? null;
          workspaceData.pinterestUrl = data.pinterestUrl ?? null;
          workspaceData.vimeoUrl = data.vimeoUrl ?? null;
          workspaceData.tiktokUrl = data.tiktokUrl ?? null;
          profileData.facebookUrl = data.facebookUrl ?? null;
          profileData.linkedinUrl = data.linkedinUrl ?? null;
          profileData.instagramUrl = data.instagramUrl ?? null;
          profileData.youtubeUrl = data.youtubeUrl ?? null;
          profileData.twitterUrl = data.twitterUrl ?? null;
          profileData.pinterestUrl = data.pinterestUrl ?? null;
          profileData.vimeoUrl = data.vimeoUrl ?? null;
          profileData.tiktokUrl = data.tiktokUrl ?? null;
        }

        if (Object.keys(workspaceData).length) {
          updatedWorkspace = await tx.realtorWorkspace.update({
            where: { id: workspace.id },
            data: workspaceData,
            select: workspaceSelect,
          });
        }

        if (Object.keys(profileData).length) {
          await tx.realtorProfile.updateMany({
            where: { workspaceId: workspace.id },
            data: profileData,
          });
        }
      }

      return { updatedUser, updatedWorkspace };
    });

    let verificationEmailSent = false;

    if (shouldRequestChange) {
      const token = await createEmailVerificationToken(user.id);
      const sent = await sendEmailChangeVerificationEmail({
        to: newEmail,
        name: displayName,
        token,
      });
      verificationEmailSent = sent.ok;
    } else if (shouldCancelPending) {
      await prisma.emailVerificationToken.deleteMany({
        where: { userId: user.id, usedAt: null },
      });
    }

    return NextResponse.json({
      user: serializeUser(result.updatedUser),
      workspace: result.updatedWorkspace,
      emailChanged: false,
      emailChangePending: Boolean(nextPendingEmail),
      pendingEmail: nextPendingEmail,
      verificationEmailSent,
    });
  } catch (error) {
    console.error('profile update error', error);
    return NextResponse.json({ error: 'Failed to update profile' }, { status: 500 });
  }
}
