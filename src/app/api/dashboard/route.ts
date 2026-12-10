import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError } from '@/lib/http';
import {
  serializeClaim,
  serializeMatch,
  serializePublicReport,
  serializeWorkflowEvent,
} from '@/lib/serializers';

export async function GET() {
  try {
    const user = await requireAuth();

    const myReports = await prisma.report.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
        workflowEvents: { orderBy: { createdAt: 'asc' } },
      },
    });

    const myReportIds = myReports.map((r) => r.id);

    const [matches, claims, unreadCount] = await Promise.all([
      prisma.match.findMany({
        where: {
          OR: [
            { lostReportId: { in: myReportIds } },
            { foundReportId: { in: myReportIds } },
          ],
        },
        orderBy: { score: 'desc' },
        include: {
          lostReport: {
            include: { images: true, user: { select: { id: true, name: true } } },
          },
          foundReport: {
            include: { images: true, user: { select: { id: true, name: true } } },
          },
        },
      }),
      prisma.claim.findMany({
        where: {
          OR: [{ claimantId: user.id }, { report: { userId: user.id } }],
        },
        orderBy: { updatedAt: 'desc' },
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
      }),
      prisma.notification.count({
        where: { userId: user.id, readAt: null },
      }),
    ]);

    return NextResponse.json({
      reports: myReports.map((r) => ({
        ...serializePublicReport(r, user),
        workflowEvents: r.workflowEvents.map(serializeWorkflowEvent),
      })),
      matches: matches.map((m) => serializeMatch(m, user)),
      claims: claims.map((c) => {
        const serialized = serializeClaim(c, user);
        if (c.claimantId !== user.id && user.role !== 'REVIEWER') {
          serialized.verificationQAs = serialized.verificationQAs.map((qa) => ({
            ...qa,
            claimantAnswer: qa.claimantAnswer
              ? '[Submitted privately for reviewer]'
              : null,
          }));
        }
        return serialized;
      }),
      unreadCount,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
