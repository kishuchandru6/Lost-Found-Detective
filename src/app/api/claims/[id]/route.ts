import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { serializeClaim, serializePublicReport } from '@/lib/serializers';

export async function GET(
  _request: Request,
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
        match: {
          include: {
            lostReport: {
              include: { images: true, user: { select: { id: true, name: true } } },
            },
            foundReport: {
              include: { images: true, user: { select: { id: true, name: true } } },
            },
          },
        },
        claimant: { select: { id: true, name: true, email: true, phoneNumber: true } },
        reviewer: { select: { id: true, name: true } },
        verificationQAs: true,
        handover: true,
      },
    });

    if (!claim) {
      return jsonError('Claim not found.', 404);
    }

    const isClaimant = claim.claimantId === user.id;
    const isReportOwner = claim.report.userId === user.id;
    const isReviewer = user.role === 'REVIEWER';

    if (!isClaimant && !isReportOwner && !isReviewer) {
      return jsonError('You are not authorized to view this claim.', 403);
    }

    const serialized = serializeClaim(claim, user);

    // Mask private answers from the report owner (only claimant and reviewer see answers)
    if (!isClaimant && !isReviewer) {
      serialized.verificationQAs = serialized.verificationQAs.map((qa) => ({
        ...qa,
        claimantAnswer: qa.claimantAnswer
          ? '[Submitted privately for reviewer verification]'
          : null,
      }));
    }

    const presets = await prisma.handoverLocationPreset.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({
      claim: serialized,
      matchComparison: claim.match
        ? {
            id: claim.match.id,
            score: claim.match.score,
            analysisMode: claim.match.analysisMode,
            lostReport: serializePublicReport(claim.match.lostReport, user),
            foundReport: serializePublicReport(claim.match.foundReport, user),
          }
        : null,
      presets,
      roleInClaim: isReviewer
        ? 'REVIEWER'
        : isClaimant
          ? 'CLAIMANT'
          : 'REPORT_OWNER',
    });
  } catch (err) {
    return handleApiError(err);
  }
}
