import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { getAuthContext } from '@/lib/auth/workspace';
import { deleteFromS3 } from '@/lib/utils/s3';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  kind: z.enum(['headshot', 'logo']),
  url: z.string().url().nullable(),
});

export async function PUT(request: NextRequest) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid image data' }, { status: 400 });
    }

    const workspace = await prisma.realtorWorkspace.findFirst({
      where: { ownerUserId: ctx.userId },
    });
    if (!workspace) {
      return NextResponse.json(
        { error: 'Only workspace owners can upload branding images.' },
        { status: 400 }
      );
    }

    const { kind, url } = parsed.data;
    const field = kind === 'headshot' ? 'headshot' : 'companyLogo';
    const previous = workspace[field];

    if (previous && previous !== url) {
      await deleteFromS3(previous);
    }

    const updated = await prisma.realtorWorkspace.update({
      where: { id: workspace.id },
      data: { [field]: url },
      select: { id: true, headshot: true, companyLogo: true },
    });

    let avatarUrl: string | null | undefined;
    if (kind === 'headshot') {
      const user = await prisma.user.update({
        where: { id: ctx.userId },
        data: { avatarUrl: url },
        select: { avatarUrl: true },
      });
      avatarUrl = user.avatarUrl;
    }

    await prisma.realtorProfile.updateMany({
      where: { workspaceId: workspace.id },
      data: kind === 'headshot' ? { headshot: url } : { companyLogo: url },
    });

    return NextResponse.json({ ...updated, avatarUrl });
  } catch (error) {
    console.error('profile image update error', error);
    return NextResponse.json({ error: 'Failed to update image' }, { status: 500 });
  }
}
