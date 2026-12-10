import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { createDeduplicatedNotification } from '@/lib/notifications';
import { serializeClaim } from '@/lib/serializers';
import { handoverUpdateSchema } from '@/lib/validation';
import { recordWorkflowEvent } from '@/lib/workflow';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;

    const claim = await prisma.claim.findUnique({
      where: { id },
      include: {
        report: true,
        match: true,
        handover: true,
      },
    });

    if (!claim) {
      return jsonError('Claim not found.', 404);
    }

    const isClaimant = claim.claimantId === user.id;
    const isReportOwner = claim.report.userId === user.id;

    if (!isClaimant && !isReportOwner) {
      return jsonError(
        'Only authorized handover participants can update recovery details.',
        403
      );
    }

    if (claim.status !== 'APPROVED' && claim.status !== 'RECOVERED') {
      return jsonError(
        'Handover coordination is only available after a human reviewer approves the claim.',
        400
      );
    }

    const body = await request.json();
    const parsed = handoverUpdateSchema.parse(body);

    const existingHandover =
      claim.handover ??
      (await prisma.handoverEvent.create({
        data: {
          claimId: claim.id,
          suggestedLocation:
            parsed.suggestedLocation ?? 'Campus Security Desk (Main Lobby)',
          status: 'PROPOSED',
        },
      }));

    const nextClaimantConsent =
      isClaimant && parsed.consentToShareContact !== undefined
        ? parsed.consentToShareContact
        : existingHandover.claimantConsent;
    const nextOwnerConsent =
      isReportOwner && parsed.consentToShareContact !== undefined
        ? parsed.consentToShareContact
        : existingHandover.ownerConsent;
    const bothConsented = nextClaimantConsent && nextOwnerConsent;

    const nextStatus = parsed.markRecovered
      ? 'RECOVERED'
      : parsed.scheduledNote || parsed.suggestedLocation
        ? 'SCHEDULED'
        : existingHandover.status;

    await prisma.handoverEvent.update({
      where: { id: existingHandover.id },
      data: {
        ...(parsed.suggestedLocation !== undefined
          ? { suggestedLocation: parsed.suggestedLocation }
          : {}),
        ...(parsed.scheduledNote !== undefined
          ? { scheduledNote: parsed.scheduledNote }
          : {}),
        claimantConsent: nextClaimantConsent,
        ownerConsent: nextOwnerConsent,
        contactShared: bothConsented,
        status: nextStatus,
        ...(parsed.markRecovered
          ? {
              recoveredAt: new Date(),
              confirmedByUserId: user.id,
            }
          : {}),
      },
    });

    const otherUserId = isClaimant ? claim.report.userId : claim.claimantId;

    if (parsed.markRecovered) {
      await prisma.claim.update({
        where: { id: claim.id },
        data: { status: 'RECOVERED' },
      });

      await prisma.report.update({
        where: { id: claim.reportId },
        data: { status: 'RECOVERED' },
      });

      if (claim.match) {
        await prisma.match.update({
          where: { id: claim.match.id },
          data: { status: 'RECOVERED' },
        });
        await prisma.report.updateMany({
          where: {
            id: { in: [claim.match.lostReportId, claim.match.foundReportId] },
          },
          data: { status: 'RECOVERED' },
        });
      }

      await recordWorkflowEvent({
        reportId: claim.reportId,
        step: 'RECOVERY_COMPLETED',
        status: 'COMPLETED',
        mode: 'SYSTEM',
        details: `Item recovery confirmed by ${user.name}. Linked claim and reports marked RECOVERED.`,
      });

      await createDeduplicatedNotification({
        userId: otherUserId,
        type: 'RECOVERY_COMPLETED',
        title: 'Item marked as recovered',
        message: `"${claim.report.title}" has been confirmed as safely recovered. Thank you for helping the community!`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `handover:${claim.id}:recovered:user:${otherUserId}`,
      });
    } else {
      await createDeduplicatedNotification({
        userId: otherUserId,
        type: 'HANDOVER_UPDATE',
        title: 'Handover plan updated',
        message: `Safe handover details for "${claim.report.title}" were updated (${parsed.suggestedLocation ?? existingHandover.suggestedLocation}).`,
        linkUrl: `/claims/${claim.id}`,
        dedupeKey: `handover:${claim.id}:update:${Date.now()}:${otherUserId}`,
      });
    }

    const updatedClaim = await prisma.claim.findUnique({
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
      claim: serializeClaim(updatedClaim!, user),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
