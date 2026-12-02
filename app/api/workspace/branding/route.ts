import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import {
  getAuthContext,
  isPlatformAdmin,
  requireWorkspaceMember,
  WorkspaceAccessError,
} from '@/lib/auth/workspace';
import { deleteFromS3 } from '@/lib/utils/s3';

export const runtime = 'nodejs';

const schema = z.object({
  workspaceId: z.string().min(1),
  companyLogo: z.string().url().nullable(),
});

export async function PUT(request: NextRequest) {
  try {
    const ctx = await getAuthContext();
    if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid branding data' }, { status: 400 });
    }

    const { workspaceId, companyLogo } = parsed.data;
    const membership = await requireWorkspaceMember(ctx, workspaceId);
    if (!isPlatformAdmin(ctx) && membership.role !== 'OWNER') {
      return NextResponse.json(
        { error: 'Only the workspace owner can change agency branding' },
        { status: 403 }
      );
    }

    const existing = await prisma.realtorWorkspace.findUnique({
      where: { id: workspaceId },
      select: { companyLogo: true },
    });
    if (!existing) {
      return NextResponse.json({ error: 'Workspace not found' }, { status: 404 });
    }

    if (existing.companyLogo && existing.companyLogo !== companyLogo) {
      try {
        await deleteFromS3(existing.companyLogo);
      } catch (error) {
        console.warn('Failed to delete old agency logo from S3', error);
      }
    }

    const updated = await prisma.realtorWorkspace.update({
      where: { id: workspaceId },
      data: { companyLogo },
      select: {
        id: true,
        name: true,
        companyName: true,
        companyLogo: true,
        updatedAt: true,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    if (error instanceof WorkspaceAccessError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Error updating agency branding:', error);
    return NextResponse.json(
      { error: 'Failed to update agency branding' },
      { status: 500 }
    );
  }
}
