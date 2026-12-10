import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { handleApiError, jsonError } from '@/lib/http';
import { runReportDetectiveWorkflow } from '@/lib/workflow';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const user = await requireAuth();

    const report = await prisma.report.findUnique({ where: { id } });
    if (!report) {
      return jsonError('Report not found.', 404);
    }

    if (report.userId !== user.id && user.role !== 'REVIEWER') {
      return jsonError('You are not authorized to retry processing for this report.', 403);
    }

    const summary = await runReportDetectiveWorkflow(id, { isRetry: true });
    return NextResponse.json({ workflow: summary });
  } catch (err) {
    return handleApiError(err);
  }
}
