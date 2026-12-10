import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import {
  createDeduplicatedNotification,
  notifyReviewersOfClaim,
} from '@/lib/notifications';
import { serializeClaim } from '@/lib/serializers';
import { claimAnswersSchema } from '@/lib/validation';
import { recordWorkflowEvent } from '@/lib/workflow';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await requireAuth();

    const claim = await prisma.claim.findUnique({
      where: { id },
      include: {
        report: {
          include: {
            images: true,
            user: { select: { id: true, name: true, email: true, phoneNumber: true } },
          },
        },
        verificationQAs: true,
      },
    });

    if (!claim) {
      return jsonError('Claim not found.', 404);
    }
    if (claim.claimantId !== user.id) {
      return jsonError('Only the claimant can submit verification answers.', 403);
    }
    if (claim.status !== 'PENDING' && claim.status !== 'NEEDS_MORE_INFO') {
      return jsonError('This claim can no longer accept new answers.', 400);
    }

    const body = await request.json();
    const parsed = claimAnswersSchema.parse(body);

    const validQaIds = new Set(claim.verificationQAs.map((q) => q.id));
    for (const item of parsed.answers) {
      if (!validQaIds.has(item.qaId)) {
        return jsonError('Invalid verification question ID.', 400);
      }
      await prisma.verificationQA.update({
        where: { id: item.qaId },
        data: { claimantAnswer: item.answer },
      });
    }

    const updatedClaim = await prisma.claim.update({
      where: { id: claim.id },
      data: { status: 'PENDING' },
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
      reportId: claim.reportId,
      step: 'AWAITING_HUMAN_REVIEW',
      status: 'PENDING',
      mode: 'SYSTEM',
      details:
        'Claimant submitted private ownership answers. Paused for authorized human reviewer decision.',
    });

    // Notify item owner (privacy-safe: zero private answers in payload)
    await createDeduplicatedNotification({
      userId: claim.report.userId,
      type: 'CLAIM_SUBMITTED',
      title: 'Ownership claim submitted for your report',
      message: `A community member answered verification questions for "${claim.report.title}". A human reviewer is verifying ownership privately.`,
      linkUrl: `/claims/${claim.id}`,
      dedupeKey: `claim:${claim.id}:owner:${claim.report.userId}:submitted`,
    });

    // Notify active reviewers
    await notifyReviewersOfClaim(claim.id, claim.report.title);

    return NextResponse.json({
      claim: serializeClaim(updatedClaim, user),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
