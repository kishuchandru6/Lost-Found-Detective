import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, requireAuth, verifyPassword } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { changePasswordSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const sessionUser = await requireAuth();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, passwordHash: true },
    });
    if (!dbUser || !verifyPassword(parsed.currentPassword, dbUser.passwordHash)) {
      return jsonError('Current password is incorrect.', 400);
    }

    await prisma.user.update({
      where: { id: dbUser.id },
      data: { passwordHash: hashPassword(parsed.newPassword) },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
