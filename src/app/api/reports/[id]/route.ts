import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser, requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import {
  serializeMatch,
  serializePublicReport,
  serializeWorkflowEvent,
} from '@/lib/serializers';
import { reportUpdateSchema } from '@/lib/validation';
import { runReportDetectiveWorkflow } from '@/lib/workflow';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const viewer = await getSessionUser();

    const report = await prisma.report.findUnique({
      where: { id },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
        workflowEvents: { orderBy: { createdAt: 'asc' } },
      },
    });

    if (!report) {
      return jsonError('Report not found.', 404);
    }

    const isOwnerOrReviewer = Boolean(
      viewer && (viewer.id === report.userId || viewer.role === 'REVIEWER')
    );

    const matches = isOwnerOrReviewer
      ? await prisma.match.findMany({
          where:
            report.type === 'LOST'
              ? { lostReportId: report.id }
              : { foundReportId: report.id },
          orderBy: { score: 'desc' },
          include: {
            lostReport: {
              include: { images: true, user: { select: { id: true, name: true } } },
            },
            foundReport: {
              include: { images: true, user: { select: { id: true, name: true } } },
            },
          },
        })
      : [];

    return NextResponse.json({
      report: serializePublicReport(report, viewer),
      matches: matches.map((m) => serializeMatch(m, viewer)),
      workflowEvents: report.workflowEvents.map(serializeWorkflowEvent),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await requireAuth();

    const existing = await prisma.report.findUnique({ where: { id } });
    if (!existing) {
      return jsonError('Report not found.', 404);
    }

    // Strict ownership check: only the owner can edit or close their report
    if (existing.userId !== user.id) {
      return jsonError('You are not authorized to modify this report.', 403);
    }

    const body = await request.json();
    const parsed = reportUpdateSchema.parse(body);

    const updated = await prisma.report.update({
      where: { id },
      data: {
        ...(parsed.title !== undefined ? { title: parsed.title } : {}),
        ...(parsed.category !== undefined ? { category: parsed.category } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description } : {}),
        ...(parsed.color !== undefined ? { color: parsed.color } : {}),
        ...(parsed.brand !== undefined ? { brand: parsed.brand } : {}),
        ...(parsed.distinguishingMarks !== undefined
          ? { distinguishingMarks: parsed.distinguishingMarks }
          : {}),
        ...(parsed.eventDate !== undefined
          ? { eventDate: new Date(parsed.eventDate) }
          : {}),
        ...(parsed.locationText !== undefined ? { locationText: parsed.locationText } : {}),
        ...(parsed.landmark !== undefined ? { landmark: parsed.landmark } : {}),
        ...(parsed.latitude !== undefined ? { latitude: parsed.latitude } : {}),
        ...(parsed.longitude !== undefined ? { longitude: parsed.longitude } : {}),
        ...(parsed.privateVerificationDetails !== undefined
          ? { privateVerificationDetails: parsed.privateVerificationDetails }
          : {}),
        ...(parsed.contactPreference !== undefined
          ? { contactPreference: parsed.contactPreference }
          : {}),
        ...(parsed.status !== undefined ? { status: parsed.status } : {}),
      },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
      },
    });

    // Re-run matching safely (deduplicated) if the report is still active
    let workflow = null;
    if (updated.status === 'OPEN' || updated.status === 'MATCHED') {
      workflow = await runReportDetectiveWorkflow(updated.id);
    }

    return NextResponse.json({
      report: serializePublicReport(updated, user),
      workflow,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await requireAuth();

    const existing = await prisma.report.findUnique({ where: { id } });
    if (!existing) {
      return jsonError('Report not found.', 404);
    }
    if (existing.userId !== user.id) {
      return jsonError('You are not authorized to close this report.', 403);
    }

    const closed = await prisma.report.update({
      where: { id },
      data: { status: 'CLOSED' },
      include: {
        images: true,
        user: { select: { id: true, name: true } },
      },
    });

    return NextResponse.json({
      report: serializePublicReport(closed, user),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
