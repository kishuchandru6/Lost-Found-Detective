import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { hashPassword, setSessionCookie } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { signUpSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`auth:signup:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Too many sign-up attempts. Please try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = signUpSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });
    if (existing) {
      return jsonError('An account with this email already exists.', 409);
    }

    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        passwordHash: hashPassword(parsed.password),
        role: 'USER',
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        contactPreference: true,
        notifyMatches: true,
        notifyClaims: true,
        notifyHandover: true,
        createdAt: true,
      },
    });

    await setSessionCookie(user.id, user.role);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
