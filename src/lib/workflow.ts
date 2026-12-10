import { prisma } from './db';
import { MATCH_SCORE_THRESHOLD } from './constants';
import { analyzeItemImageWithGemini, isGeminiConfigured } from './gemini';
import { computeIntelligentMatch } from './matching';
import { createDeduplicatedNotification } from './notifications';
import { storageProvider } from './storage';

export async function recordWorkflowEvent(params: {
  reportId: string;
  step: string;
  status: 'COMPLETED' | 'PENDING' | 'FAILED' | 'SKIPPED';
  mode?: 'GEMINI' | 'FALLBACK' | 'SYSTEM';
  details?: string;
}) {
  return prisma.workflowEvent.create({
    data: {
      reportId: params.reportId,
      step: params.step,
      status: params.status,
      mode: params.mode ?? 'SYSTEM',
      details: params.details ?? null,
    },
  });
}

export interface WorkflowRunSummary {
  reportId: string;
  analysisMode: 'GEMINI' | 'FALLBACK';
  matchesFound: number;
  notificationsCreated: number;
  failedStep?: string;
}

/**
 * Runs the observable, idempotent agentic detective workflow for a report:
 * 1. REPORT_DETECTED
 * 2. CONTENT_ANALYZED (optional Gemini multimodal photo analysis or deterministic fallback)
 * 3. MATCHES_RANKED (scores active opposite-type reports & upserts matches)
 * 4. NOTIFICATIONS_DISPATCHED (deduplicated alerts to both owners)
 *
 * Never crashes the caller if an individual step fails; logs a FAILED event so the user can retry.
 */
export async function runReportDetectiveWorkflow(
  reportId: string,
  options: { isRetry?: boolean } = {}
): Promise<WorkflowRunSummary> {
  const geminiActive = isGeminiConfigured();
  let effectiveMode: 'GEMINI' | 'FALLBACK' = geminiActive ? 'GEMINI' : 'FALLBACK';

  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: { images: true, user: { select: { id: true, name: true } } },
  });

  if (!report) {
    return {
      reportId,
      analysisMode: effectiveMode,
      matchesFound: 0,
      notificationsCreated: 0,
      failedStep: 'REPORT_DETECTED',
    };
  }

  // Step 1: REPORT_DETECTED
  await recordWorkflowEvent({
    reportId,
    step: 'REPORT_DETECTED',
    status: 'COMPLETED',
    mode: 'SYSTEM',
    details: options.isRetry
      ? 'Workflow retry initiated safely with idempotent match & alert deduplication.'
      : `${report.type} report "${report.title}" registered for automated detective matching.`,
  });

  // Step 2: CONTENT_ANALYZED
  try {
    let analyzedCount = 0;
    if (geminiActive && report.images.length > 0) {
      for (const img of report.images) {
        if (img.aiSummary) {
          analyzedCount += 1;
          continue;
        }
        const fileData = await storageProvider.readImage(img.storageKey);
        if (!fileData) continue;
        const analysis = await analyzeItemImageWithGemini(
          fileData.buffer.toString('base64'),
          fileData.mimeType,
          report.title,
          report.category
        );
        if (analysis) {
          await prisma.reportImage.update({
            where: { id: img.id },
            data: { aiSummary: analysis.summary },
          });
          analyzedCount += 1;
        }
      }
    }

    await recordWorkflowEvent({
      reportId,
      step: 'CONTENT_ANALYZED',
      status: 'COMPLETED',
      mode: geminiActive && analyzedCount > 0 ? 'GEMINI' : 'FALLBACK',
      details:
        geminiActive && analyzedCount > 0
          ? `Extracted structured attributes and analyzed ${analyzedCount} photo(s) via Gemini.`
          : report.images.length > 0
            ? 'Extracted text/attribute cues in Deterministic Fallback Mode (photo analysis skipped without Gemini).'
            : 'Extracted text, category, date, and location cues (no photos attached; no penalty applied).',
    });
  } catch (err) {
    await recordWorkflowEvent({
      reportId,
      step: 'CONTENT_ANALYZED',
      status: 'FAILED',
      mode: effectiveMode,
      details: `Content analysis encountered an error: ${err instanceof Error ? err.message : 'Unknown error'}.`,
    });
    return {
      reportId,
      analysisMode: effectiveMode,
      matchesFound: 0,
      notificationsCreated: 0,
      failedStep: 'CONTENT_ANALYZED',
    };
  }

  // Reload report with updated image AI summaries
  const refreshedReport = await prisma.report.findUnique({
    where: { id: reportId },
    include: { images: true },
  });
  if (!refreshedReport) {
    return {
      reportId,
      analysisMode: effectiveMode,
      matchesFound: 0,
      notificationsCreated: 0,
      failedStep: 'MATCHES_RANKED',
    };
  }

  // Step 3: MATCHES_RANKED
  const persistedMatches: {
    matchId: string;
    score: number;
    lostReportId: string;
    foundReportId: string;
    lostUserId: string;
    foundUserId: string;
    lostTitle: string;
    foundTitle: string;
  }[] = [];

  try {
    const oppositeType = refreshedReport.type === 'LOST' ? 'FOUND' : 'LOST';
    const candidates = await prisma.report.findMany({
      where: {
        type: oppositeType,
        status: { in: ['OPEN', 'MATCHED'] },
        id: { not: refreshedReport.id },
      },
      include: { images: true },
    });

    for (const candidate of candidates) {
      const lost = refreshedReport.type === 'LOST' ? refreshedReport : candidate;
      const found = refreshedReport.type === 'FOUND' ? refreshedReport : candidate;

      const result = await computeIntelligentMatch(lost, found);
      effectiveMode = result.analysisMode;

      if (result.score >= MATCH_SCORE_THRESHOLD) {
        const saved = await prisma.match.upsert({
          where: {
            lostReportId_foundReportId: {
              lostReportId: lost.id,
              foundReportId: found.id,
            },
          },
          update: {
            score: result.score,
            explanationJson: JSON.stringify(result.explanation),
            analysisMode: result.analysisMode,
          },
          create: {
            lostReportId: lost.id,
            foundReportId: found.id,
            score: result.score,
            explanationJson: JSON.stringify(result.explanation),
            analysisMode: result.analysisMode,
            status: 'POTENTIAL',
          },
        });

        // Mark both OPEN reports as MATCHED (preserve CLAIMED/RECOVERED/CLOSED)
        if (lost.status === 'OPEN') {
          await prisma.report.update({
            where: { id: lost.id },
            data: { status: 'MATCHED' },
          });
        }
        if (found.status === 'OPEN') {
          await prisma.report.update({
            where: { id: found.id },
            data: { status: 'MATCHED' },
          });
        }

        persistedMatches.push({
          matchId: saved.id,
          score: saved.score,
          lostReportId: lost.id,
          foundReportId: found.id,
          lostUserId: lost.userId,
          foundUserId: found.userId,
          lostTitle: lost.title,
          foundTitle: found.title,
        });
      }
    }

    await recordWorkflowEvent({
      reportId,
      step: 'MATCHES_RANKED',
      status: 'COMPLETED',
      mode: effectiveMode,
      details:
        persistedMatches.length > 0
          ? `Ranked ${candidates.length} opposite-type report(s) and persisted ${persistedMatches.length} potential match(es) above threshold (${MATCH_SCORE_THRESHOLD}/100).`
          : `Evaluated ${candidates.length} opposite-type report(s); no candidates crossed the ${MATCH_SCORE_THRESHOLD}/100 similarity threshold yet.`,
    });
  } catch (err) {
    await recordWorkflowEvent({
      reportId,
      step: 'MATCHES_RANKED',
      status: 'FAILED',
      mode: effectiveMode,
      details: `Match ranking failed: ${err instanceof Error ? err.message : 'Unknown error'}.`,
    });
    return {
      reportId,
      analysisMode: effectiveMode,
      matchesFound: 0,
      notificationsCreated: 0,
      failedStep: 'MATCHES_RANKED',
    };
  }

  // Step 4: NOTIFICATIONS_DISPATCHED
  let notificationsCreated = 0;
  try {
    for (const m of persistedMatches) {
      // Notify lost item owner
      const n1 = await createDeduplicatedNotification({
        userId: m.lostUserId,
        type: 'MATCH_FOUND',
        title: `Potential match found (${m.score}% similarity)`,
        message: `Your lost report "${m.lostTitle}" matched a found item ("${m.foundTitle}"). Review the factor breakdown and submit an ownership claim if it looks like yours.`,
        linkUrl: `/dashboard#match-${m.matchId}`,
        dedupeKey: `match:${m.matchId}:user:${m.lostUserId}`,
      });
      if (n1.created) notificationsCreated += 1;

      // Notify found item reporter (avoid double notifying if same user)
      if (m.foundUserId !== m.lostUserId) {
        const n2 = await createDeduplicatedNotification({
          userId: m.foundUserId,
          type: 'MATCH_FOUND',
          title: `Potential owner match (${m.score}% similarity)`,
          message: `The found item "${m.foundTitle}" matched a lost report ("${m.lostTitle}"). If the owner submits a claim, a reviewer will verify ownership privately.`,
          linkUrl: `/dashboard#match-${m.matchId}`,
          dedupeKey: `match:${m.matchId}:user:${m.foundUserId}`,
        });
        if (n2.created) notificationsCreated += 1;
      }
    }

    await recordWorkflowEvent({
      reportId,
      step: 'NOTIFICATIONS_DISPATCHED',
      status: persistedMatches.length > 0 ? 'COMPLETED' : 'SKIPPED',
      mode: 'SYSTEM',
      details:
        persistedMatches.length > 0
          ? `Dispatched ${notificationsCreated} new deduplicated alert(s) across ${persistedMatches.length} potential match(es).`
          : 'No new match notifications needed.',
    });
  } catch (err) {
    await recordWorkflowEvent({
      reportId,
      step: 'NOTIFICATIONS_DISPATCHED',
      status: 'FAILED',
      mode: 'SYSTEM',
      details: `Notification dispatch error: ${err instanceof Error ? err.message : 'Unknown error'}.`,
    });
    return {
      reportId,
      analysisMode: effectiveMode,
      matchesFound: persistedMatches.length,
      notificationsCreated,
      failedStep: 'NOTIFICATIONS_DISPATCHED',
    };
  }

  return {
    reportId,
    analysisMode: effectiveMode,
    matchesFound: persistedMatches.length,
    notificationsCreated,
  };
}
