import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { setSessionCookie, verifyPassword } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { signInSchema } from '@/lib/validation';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`auth:signin:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Too many sign-in attempts. Please try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = signInSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !verifyPassword(parsed.password, user.passwordHash)) {
      return jsonError('Invalid email or password.', 401);
    }

    await setSessionCookie(user.id, user.role);

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        contactPreference: user.contactPreference,
        notifyMatches: user.notifyMatches,
        notifyClaims: user.notifyClaims,
        notifyHandover: user.notifyHandover,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
