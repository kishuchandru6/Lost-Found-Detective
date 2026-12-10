export const ITEM_CATEGORIES = [
  'Electronics',
  'Keys',
  'Wallet & ID',
  'Bags & Luggage',
  'Jewelry & Watches',
  'Clothing',
  'Documents',
  'Other',
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const REPORT_TYPES = ['LOST', 'FOUND'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_STATUSES = [
  'OPEN',
  'MATCHED',
  'CLAIMED',
  'RECOVERED',
  'CLOSED',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const CLAIM_STATUSES = [
  'PENDING',
  'NEEDS_MORE_INFO',
  'APPROVED',
  'REJECTED',
  'RECOVERED',
] as const;
export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export const CONTACT_PREFERENCES = [
  'IN_APP_ONLY',
  'OPT_IN_AFTER_APPROVAL',
] as const;
export type ContactPreference = (typeof CONTACT_PREFERENCES)[number];

export const USER_ROLES = ['USER', 'REVIEWER'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const WORKFLOW_STEPS = [
  'REPORT_DETECTED',
  'CONTENT_ANALYZED',
  'MATCHES_RANKED',
  'NOTIFICATIONS_DISPATCHED',
  'VERIFICATION_PREPARED',
  'AWAITING_HUMAN_REVIEW',
  'RECOVERY_COMPLETED',
] as const;
export type WorkflowStep = (typeof WORKFLOW_STEPS)[number];

export const WORKFLOW_STEP_META: Record<
  WorkflowStep,
  { label: string; description: string }
> = {
  REPORT_DETECTED: {
    label: 'Report Detected',
    description: 'Report created or updated and queued for detective analysis.',
  },
  CONTENT_ANALYZED: {
    label: 'Content Analyzed',
    description: 'Item attributes, text cues, and uploaded photos inspected.',
  },
  MATCHES_RANKED: {
    label: 'Matches Ranked',
    description: 'Opposite-type active reports scored and persisted.',
  },
  NOTIFICATIONS_DISPATCHED: {
    label: 'Notifications Dispatched',
    description: 'Deduplicated in-app alerts sent to relevant participants.',
  },
  VERIFICATION_PREPARED: {
    label: 'Verification Prepared',
    description: 'Private ownership verification questions generated.',
  },
  AWAITING_HUMAN_REVIEW: {
    label: 'Awaiting Human Review',
    description: 'Paused for an authorized human reviewer to verify ownership.',
  },
  RECOVERY_COMPLETED: {
    label: 'Recovery Completed',
    description: 'Safe handover confirmed and linked reports marked recovered.',
  },
};

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_IMAGES_PER_REPORT = 4;

export const MATCH_SCORE_THRESHOLD = 35;

export const SESSION_COOKIE_NAME = 'lfd_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days
