import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/http';
import { updateProfileSchema } from '@/lib/validation';

export async function GET() {
  try {
    const user = await requireAuth();
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        name: parsed.name,
        ...(parsed.phoneNumber !== undefined
          ? { phoneNumber: parsed.phoneNumber }
          : {}),
        ...(parsed.contactPreference !== undefined
          ? { contactPreference: parsed.contactPreference }
          : {}),
        ...(parsed.notifyMatches !== undefined
          ? { notifyMatches: parsed.notifyMatches }
          : {}),
        ...(parsed.notifyClaims !== undefined
          ? { notifyClaims: parsed.notifyClaims }
          : {}),
        ...(parsed.notifyHandover !== undefined
          ? { notifyHandover: parsed.notifyHandover }
          : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        phoneNumber: true,
        role: true,
        contactPreference: true,
        notifyMatches: true,
        notifyClaims: true,
        notifyHandover: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
