import { prisma } from './db';

export type NotificationType =
  | 'MATCH_FOUND'
  | 'CLAIM_SUBMITTED'
  | 'CLAIM_DECISION'
  | 'HANDOVER_UPDATE'
  | 'RECOVERY_COMPLETED';

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string | null;
  dedupeKey: string;
}

/**
 * Creates a persistent in-app notification safely and idempotently.
 * Uses the database-level @@unique([userId, dedupeKey]) constraint via upsert
 * so retrying workflows or re-running matching never duplicates alerts or throws.
 */
export async function createDeduplicatedNotification(
  input: CreateNotificationInput
): Promise<{ created: boolean; emailSent: boolean }> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: {
      id: true,
      notifyMatches: true,
      notifyClaims: true,
      notifyHandover: true,
    },
  });
  if (!user) {
    return { created: false, emailSent: false };
  }

  // Respect user notification toggles
  if (input.type === 'MATCH_FOUND' && !user.notifyMatches) {
    return { created: false, emailSent: false };
  }
  if (
    (input.type === 'CLAIM_SUBMITTED' || input.type === 'CLAIM_DECISION') &&
    !user.notifyClaims
  ) {
    return { created: false, emailSent: false };
  }
  if (
    (input.type === 'HANDOVER_UPDATE' || input.type === 'RECOVERY_COMPLETED') &&
    !user.notifyHandover
  ) {
    return { created: false, emailSent: false };
  }

  const existing = await prisma.notification.findUnique({
    where: {
      userId_dedupeKey: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    },
    select: { id: true },
  });

  if (existing) {
    return { created: false, emailSent: false };
  }

  // Upsert guards against concurrent race conditions on the unique key
  await prisma.notification.upsert({
    where: {
      userId_dedupeKey: {
        userId: input.userId,
        dedupeKey: input.dedupeKey,
      },
    },
    update: {},
    create: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      linkUrl: input.linkUrl ?? null,
      dedupeKey: input.dedupeKey,
    },
  });

  // Honest email delivery check: only claim email sent if SMTP is actually configured and dispatched
  const smtpConfigured = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_FROM?.trim()
  );

  // Note: Local-first setup delivers via persistent in-app notifications.
  // If SMTP is configured in production, an external mail transport would be invoked here.
  return { created: true, emailSent: false && smtpConfigured };
}

/**
 * Notifies all active REVIEWER accounts about a newly submitted claim
 * without exposing private answers or expected verification hints.
 */
export async function notifyReviewersOfClaim(
  claimId: string,
  reportTitle: string
): Promise<number> {
  const reviewers = await prisma.user.findMany({
    where: { role: 'REVIEWER' },
    select: { id: true },
  });

  let count = 0;
  for (const reviewer of reviewers) {
    const res = await createDeduplicatedNotification({
      userId: reviewer.id,
      type: 'CLAIM_SUBMITTED',
      title: 'New ownership claim awaiting review',
      message: `A community member submitted a verification claim for "${reportTitle}". Open the Reviewer Queue to inspect answers privately.`,
      linkUrl: `/review`,
      dedupeKey: `claim:${claimId}:reviewer:${reviewer.id}:submitted`,
    });
    if (res.created) count += 1;
  }
  return count;
}
