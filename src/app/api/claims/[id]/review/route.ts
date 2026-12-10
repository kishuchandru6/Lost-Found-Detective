import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireReviewer } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { createDeduplicatedNotification } from '@/lib/notifications';
import { serializeClaim } from '@/lib/serializers';
import { claimReviewSchema } from '@/lib/validation';
import { recordWorkflowEvent } from '@/lib/workflow';

/**
 * Human-in-the-loop ownership review endpoint.
 * Strictly restricted to REVIEWER accounts; AI never auto-approves claims.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const reviewer = await requireReviewer();
    const { id } = await context.params;

    const claim = await prisma.claim.findUnique({
      where: { id },
      include: {
        report: true,
        handover: true,
      },
    });

    if (!claim) {
      return jsonError('Claim not found.', 404);
    }
    if (claim.status === 'RECOVERED') {
      return jsonError('Recovered claims cannot be modified.', 400);
    }

    const body = await request.json();
    const parsed = claimReviewSchema.parse(body);

    const updated = await prisma.claim.update({
      where: { id: claim.id },
      data: {
        status: parsed.decision,
        reviewerId: reviewer.id,
        reviewerNote: parsed.reviewerNote,
        reviewedAt: new Date(),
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

    if (parsed.decision === 'APPROVED') {
      // Unlock handover workspace with default safe public preset
      const defaultPreset = await prisma.handoverLocationPreset.findFirst({
        where: { isActive: true },
        orderBy: { name: 'asc' },
      });

      if (!claim.handover) {
        await prisma.handoverEvent.create({
          data: {
            claimId: claim.id,
            suggestedLocation:
              defaultPreset?.name ?? 'Campus Security Desk (Main Lobby)',
            status: 'PROPOSED',
          },
        });
      }

      await prisma.report.update({
        where: { id: claim.reportId },
        data: { status: 'CLAIMED' },
      });
      if (claim.matchId) {
        await prisma.match.update({
          where: { id: claim.matchId },
          data: { status: 'CLAIMED' },
        });
      }

      await recordWorkflowEvent({
        reportId: claim.reportId,
        step: 'AWAITING_HUMAN_REVIEW',
        status: 'COMPLETED',
        mode: 'SYSTEM',
        details: `Claim approved by reviewer ${reviewer.name}. Safe handover workspace unlocked.`,
      });

      // Notify claimant
      await createDeduplicatedNotification({
        userId: claim.claimantId,
        type: 'CLAIM_DECISION',
        title: 'Ownership claim approved — coordinate safe handover',
        message: `Your claim for "${claim.report.title}" was approved by a reviewer. Open the private handover workspace to choose a safe public pickup spot.`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `claim:${claim.id}:status:APPROVED:user:${claim.claimantId}`,
      });

      // Notify report owner
      await createDeduplicatedNotification({
        userId: claim.report.userId,
        type: 'HANDOVER_UPDATE',
        title: 'Claim approved — safe handover workspace ready',
        message: `A reviewer verified ownership for "${claim.report.title}". Coordinate a safe public handover in your claim workspace.`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `claim:${claim.id}:status:APPROVED:user:${claim.report.userId}`,
      });
    } else if (parsed.decision === 'NEEDS_MORE_INFO') {
      await recordWorkflowEvent({
        reportId: claim.reportId,
        step: 'AWAITING_HUMAN_REVIEW',
        status: 'PENDING',
        mode: 'SYSTEM',
        details: `Reviewer ${reviewer.name} requested additional verification details from claimant.`,
      });

      await createDeduplicatedNotification({
        userId: claim.claimantId,
        type: 'CLAIM_DECISION',
        title: 'More information requested on your claim',
        message: `A reviewer asked for additional details on your claim for "${claim.report.title}". Open your claim to update your answers.`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `claim:${claim.id}:status:NEEDS_MORE_INFO:${updated.reviewedAt?.getTime() ?? Date.now()}`,
      });
    } else if (parsed.decision === 'REJECTED') {
      await recordWorkflowEvent({
        reportId: claim.reportId,
        step: 'AWAITING_HUMAN_REVIEW',
        status: 'COMPLETED',
        mode: 'SYSTEM',
        details: `Claim rejected by reviewer ${reviewer.name}.`,
      });

      await createDeduplicatedNotification({
        userId: claim.claimantId,
        type: 'CLAIM_DECISION',
        title: 'Ownership claim not approved',
        message: `Your claim for "${claim.report.title}" was not approved after human review. Open the claim to read the reviewer's note.`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `claim:${claim.id}:status:REJECTED:user:${claim.claimantId}`,
      });
    }

    const finalClaim = await prisma.claim.findUnique({
      where: { id: claim.id },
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
      claim: serializeClaim(finalClaim ?? updated, reviewer),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
