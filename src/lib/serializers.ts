import type {
  Claim,
  HandoverEvent,
  Match,
  Notification,
  Report,
  ReportImage,
  User,
  VerificationQA,
  WorkflowEvent,
} from '@prisma/client';

/**
 * Public-safe representation of a report.
 * Strictly strips privateVerificationDetails, exact sensitive coordinates, and personal email.
 */
export function serializePublicReport(
  report: Report & {
    images?: ReportImage[];
    user?: Pick<User, 'id' | 'name'>;
    _count?: { lostMatches?: number; foundMatches?: number; claims?: number };
  },
  viewer?: { id: string; role: string } | null
) {
  const isOwner = Boolean(viewer && viewer.id === report.userId);
  const isReviewer = Boolean(viewer && viewer.role === 'REVIEWER');

  return {
    id: report.id,
    type: report.type,
    title: report.title,
    category: report.category,
    description: report.description,
    color: report.color,
    brand: report.brand,
    distinguishingMarks: report.distinguishingMarks,
    eventDate: report.eventDate.toISOString(),
    locationText: report.locationText,
    landmark: report.landmark,
    // Publicly omit exact coordinates to avoid exposing sensitive home/work spots;
    // owners and reviewers can view coordinates for verification.
    latitude: isOwner || isReviewer ? report.latitude : null,
    longitude: isOwner || isReviewer ? report.longitude : null,
    contactPreference: report.contactPreference,
    status: report.status,
    isDemo: report.isDemo,
    userId: report.userId,
    reporterName: report.user?.name ?? 'Community Member',
    createdAt: report.createdAt.toISOString(),
    updatedAt: report.updatedAt.toISOString(),
    images: (report.images ?? []).map((img) => ({
      id: img.id,
      url: `/api/uploads/${img.storageKey}`,
      mimeType: img.mimeType,
      sizeBytes: img.sizeBytes,
      aiSummary: img.aiSummary,
    })),
    // Private verification details are NEVER sent to other users or anonymous visitors
    ...(isOwner || isReviewer
      ? { privateVerificationDetails: report.privateVerificationDetails }
      : {}),
    canEdit: isOwner,
  };
}

/**
 * Serializes verification QAs.
 * Zero-Leak Guarantee: expectedHintRef is ONLY included when explicitly requested for an authorized REVIEWER.
 */
export function serializeVerificationQA(
  qa: VerificationQA,
  options: { includeExpectedHintForReviewer?: boolean } = {}
) {
  return {
    id: qa.id,
    claimId: qa.claimId,
    question: qa.question,
    claimantAnswer: qa.claimantAnswer,
    createdAt: qa.createdAt.toISOString(),
    ...(options.includeExpectedHintForReviewer
      ? { expectedHintRef: qa.expectedHintRef }
      : {}),
  };
}

export function serializeMatch(
  match: Match & {
    lostReport?: Report & { images?: ReportImage[]; user?: Pick<User, 'id' | 'name'> };
    foundReport?: Report & { images?: ReportImage[]; user?: Pick<User, 'id' | 'name'> };
  },
  viewer?: { id: string; role: string } | null
) {
  let explanation: unknown = null;
  try {
    explanation = JSON.parse(match.explanationJson);
  } catch {
    explanation = { summary: 'Similarity breakdown unavailable.' };
  }

  return {
    id: match.id,
    lostReportId: match.lostReportId,
    foundReportId: match.foundReportId,
    score: match.score,
    explanation,
    analysisMode: match.analysisMode,
    status: match.status,
    createdAt: match.createdAt.toISOString(),
    updatedAt: match.updatedAt.toISOString(),
    lostReport: match.lostReport
      ? serializePublicReport(match.lostReport, viewer)
      : undefined,
    foundReport: match.foundReport
      ? serializePublicReport(match.foundReport, viewer)
      : undefined,
  };
}

export function serializeNotification(notification: Notification) {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    linkUrl: notification.linkUrl,
    readAt: notification.readAt ? notification.readAt.toISOString() : null,
    createdAt: notification.createdAt.toISOString(),
  };
}

export function serializeWorkflowEvent(event: WorkflowEvent) {
  return {
    id: event.id,
    reportId: event.reportId,
    step: event.step,
    status: event.status,
    mode: event.mode,
    details: event.details,
    createdAt: event.createdAt.toISOString(),
  };
}

export function serializeHandover(
  handover: HandoverEvent,
  participants?: {
    claimant?: Pick<User, 'id' | 'name' | 'email' | 'phoneNumber'>;
    owner?: Pick<User, 'id' | 'name' | 'email' | 'phoneNumber'>;
  }
) {
  const bothConsented = handover.claimantConsent && handover.ownerConsent;
  return {
    id: handover.id,
    claimId: handover.claimId,
    suggestedLocation: handover.suggestedLocation,
    scheduledNote: handover.scheduledNote,
    contactShared: bothConsented || handover.contactShared,
    claimantConsent: handover.claimantConsent,
    ownerConsent: handover.ownerConsent,
    status: handover.status,
    recoveredAt: handover.recoveredAt ? handover.recoveredAt.toISOString() : null,
    confirmedByUserId: handover.confirmedByUserId,
    createdAt: handover.createdAt.toISOString(),
    updatedAt: handover.updatedAt.toISOString(),
    // Only reveal contact email & phone if BOTH participants explicitly consented after approval
    sharedContacts:
      bothConsented && participants
        ? {
            claimant: participants.claimant
              ? {
                  id: participants.claimant.id,
                  name: participants.claimant.name,
                  email: participants.claimant.email,
                  phoneNumber: participants.claimant.phoneNumber ?? null,
                }
              : null,
            owner: participants.owner
              ? {
                  id: participants.owner.id,
                  name: participants.owner.name,
                  email: participants.owner.email,
                  phoneNumber: participants.owner.phoneNumber ?? null,
                }
              : null,
          }
        : null,
  };
}

export function serializeClaim(
  claim: Claim & {
    report?: Report & {
      images?: ReportImage[];
      user?: Pick<User, 'id' | 'name' | 'email' | 'phoneNumber'>;
    };
    claimant?: Pick<User, 'id' | 'name' | 'email' | 'phoneNumber'>;
    reviewer?: Pick<User, 'id' | 'name'> | null;
    verificationQAs?: VerificationQA[];
    handover?: HandoverEvent | null;
  },
  viewer: { id: string; role: string }
) {
  const isReviewer = viewer.role === 'REVIEWER';
  return {
    id: claim.id,
    matchId: claim.matchId,
    reportId: claim.reportId,
    claimantId: claim.claimantId,
    claimantName: claim.claimant?.name ?? 'Community Member',
    status: claim.status,
    reviewerId: claim.reviewerId,
    reviewerName: claim.reviewer?.name ?? null,
    reviewerNote: claim.reviewerNote,
    reviewedAt: claim.reviewedAt ? claim.reviewedAt.toISOString() : null,
    createdAt: claim.createdAt.toISOString(),
    updatedAt: claim.updatedAt.toISOString(),
    report: claim.report ? serializePublicReport(claim.report, viewer) : undefined,
    verificationQAs: (claim.verificationQAs ?? []).map((qa) =>
      serializeVerificationQA(qa, {
        includeExpectedHintForReviewer: isReviewer,
      })
    ),
    handover: claim.handover
      ? serializeHandover(claim.handover, {
          claimant: claim.claimant,
          owner: claim.report?.user,
        })
      : null,
  };
}
