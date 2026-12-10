import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { getIntegrationStatus } from '@/lib/env';
import { handleApiError } from '@/lib/http';

export async function GET() {
  try {
    const user = await getSessionUser();
    const integrations = getIntegrationStatus();
    const presets = await prisma.handoverLocationPreset.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });

    let adminHealth: {
      totalReports: number;
      totalMatches: number;
      pendingClaims: number;
      failedWorkflowEvents: {
        id: string;
        reportId: string;
        step: string;
        details: string | null;
        createdAt: string;
        reportTitle: string;
      }[];
    } | null = null;

    if (user?.role === 'REVIEWER') {
      const [totalReports, totalMatches, pendingClaims, failedEvents] =
        await Promise.all([
          prisma.report.count(),
          prisma.match.count(),
          prisma.claim.count({
            where: { status: { in: ['PENDING', 'NEEDS_MORE_INFO'] } },
          }),
          prisma.workflowEvent.findMany({
            where: { status: 'FAILED' },
            orderBy: { createdAt: 'desc' },
            take: 15,
            include: { report: { select: { title: true } } },
          }),
        ]);

      adminHealth = {
        totalReports,
        totalMatches,
        pendingClaims,
        failedWorkflowEvents: failedEvents.map((e) => ({
          id: e.id,
          reportId: e.reportId,
          step: e.step,
          details: e.details,
          createdAt: e.createdAt.toISOString(),
          reportTitle: e.report.title,
        })),
      };
    }

    return NextResponse.json({
      integrations,
      presets,
      adminHealth,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
