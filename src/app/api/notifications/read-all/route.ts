import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/http';

export async function POST() {
  try {
    const user = await requireAuth();

    const result = await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });

    return NextResponse.json({
      updatedCount: result.count,
      unreadCount: 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
