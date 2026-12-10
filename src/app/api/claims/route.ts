import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { checkRateLimit, getClientIp } from '@/lib/rate-limit';
import { serializeClaim } from '@/lib/serializers';
import { claimCreateSchema } from '@/lib/validation';
import { generateVerificationQuestions } from '@/lib/verification';
import { recordWorkflowEvent } from '@/lib/workflow';

export async function GET(request: Request) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope'); // 'queue' (reviewer) | 'mine'

    if (scope === 'queue') {
      if (user.role !== 'REVIEWER') {
        return jsonError('Reviewer authorization required.', 403);
      }
      const claims = await prisma.claim.findMany({
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
        include: {
          report: {
            include: {
              images: true,
              user: { select: { id: true, name: true, email: true, phoneNumber: true } },
            },
          },
          claimant: { select: { id: true, name: true, email: true, phoneNumber: true } },
          reviewer: { select: { id: true, name: true } },
          verificationQAs: true,
          handover: true,
        },
      });
      return NextResponse.json({
        claims: claims.map((c) => serializeClaim(c, user)),
      });
    }

    const claims = await prisma.claim.findMany({
      where: {
        OR: [{ claimantId: user.id }, { report: { userId: user.id } }],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        report: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, phoneNumber: true } },
          },
        },
        claimant: { select: { id: true, name: true, email: true, phoneNumber: true } },
        reviewer: { select: { id: true, name: true } },
        verificationQAs: true,
        handover: true,
      },
    });

    // Mask private claimant answers from report owners who are neither claimant nor reviewer
    const serialized = claims.map((c) => {
      const base = serializeClaim(c, user);
      if (c.claimantId !== user.id && user.role !== 'REVIEWER') {
        base.verificationQAs = base.verificationQAs.map((qa) => ({
          ...qa,
          claimantAnswer: qa.claimantAnswer ? '[Submitted privately for reviewer]' : null,
        }));
      }
      return base;
    });

    return NextResponse.json({ claims: serialized });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`claim:create:${user.id}:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Too many claim submissions. Please try again in ${rl.retryAfterSeconds}s.`,
        429
      );
    }

    const body = await request.json();
    const parsed = claimCreateSchema.parse(body);

    const report = await prisma.report.findUnique({
      where: { id: parsed.reportId },
      include: {
        images: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!report) {
      return jsonError('Target report not found.', 404);
    }
    if (report.userId === user.id) {
      return jsonError('You cannot submit a claim on your own report.', 400);
    }
    if (report.status === 'RECOVERED' || report.status === 'CLOSED') {
      return jsonError('This report is no longer open for claims.', 400);
    }

    // Check if the user already has an active claim on this report
    const existingClaim = await prisma.claim.findFirst({
      where: {
        reportId: report.id,
        claimantId: user.id,
        status: { in: ['PENDING', 'NEEDS_MORE_INFO', 'APPROVED'] },
      },
      include: {
        report: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, phoneNumber: true } },
          },
        },
        claimant: { select: { id: true, name: true, email: true, phoneNumber: true } },
        reviewer: { select: { id: true, name: true } },
        verificationQAs: true,
        handover: true,
      },
    });

    if (existingClaim) {
      return NextResponse.json(
        { claim: serializeClaim(existingClaim, user), existing: true },
        { status: 200 }
      );
    }

    // Generate non-leaking verification questions from privateVerificationDetails
    const generated = await generateVerificationQuestions({
      itemTitle: report.title,
      category: report.category,
      privateVerificationDetails: report.privateVerificationDetails,
    });

    const claim = await prisma.claim.create({
      data: {
        reportId: report.id,
        matchId: parsed.matchId ?? null,
        claimantId: user.id,
        status: 'PENDING',
        verificationQAs: {
          create: generated.questions.map((q) => ({
            question: q.question,
            expectedHintRef: q.expectedHintRef,
          })),
        },
      },
      include: {
        report: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, phoneNumber: true } },
          },
        },
        claimant: { select: { id: true, name: true, email: true, phoneNumber: true } },
        reviewer: { select: { id: true, name: true } },
        verificationQAs: true,
        handover: true,
      },
    });

    await recordWorkflowEvent({
      reportId: report.id,
      step: 'VERIFICATION_PREPARED',
      status: 'COMPLETED',
      mode: generated.mode,
      details: `Prepared ${generated.questions.length} private ownership verification question(s) without exposing hidden clues.`,
    });

    return NextResponse.json(
      { claim: serializeClaim(claim, user) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
