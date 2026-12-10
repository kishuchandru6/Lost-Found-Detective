import { z } from 'zod';
import {
  CONTACT_PREFERENCES,
  ITEM_CATEGORIES,
  REPORT_STATUSES,
  REPORT_TYPES,
} from './constants';

/**
 * Strips control characters and collapses extraneous whitespace.
 * React escapes HTML by default; this also keeps stored text clean.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

const cleanString = (min: number, max: number) =>
  z.string().transform(sanitizeText).pipe(z.string().min(min).max(max));

const optionalCleanString = (max: number) =>
  z
    .string()
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined || v === null) return null;
      const cleaned = sanitizeText(v);
      return cleaned.length > 0 ? cleaned : null;
    })
    .pipe(z.string().max(max).nullable());

export const signUpSchema = z.object({
  name: cleanString(2, 80),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(120),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be at most 128 characters.'),
});

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const updateProfileSchema = z.object({
  name: cleanString(2, 80),
  phoneNumber: z
    .string()
    .optional()
    .nullable()
    .transform((v) => {
      if (v === undefined || v === null) return null;
      const cleaned = sanitizeText(v);
      return cleaned.length > 0 ? cleaned : null;
    })
    .refine(
      (v) => v === null || /^[+\d\s().-]{7,25}$/.test(v),
      'Please enter a valid phone number (7–25 digits/characters, e.g., +1 555-019-2834).'
    ),
  contactPreference: z.enum(CONTACT_PREFERENCES).optional(),
  notifyMatches: z.boolean().optional(),
  notifyClaims: z.boolean().optional(),
  notifyHandover: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters.')
    .max(128),
});

export const reportCreateSchema = z.object({
  type: z.enum(REPORT_TYPES),
  title: cleanString(3, 120),
  category: z.enum(ITEM_CATEGORIES),
  description: cleanString(10, 2000),
  color: optionalCleanString(60),
  brand: optionalCleanString(80),
  distinguishingMarks: optionalCleanString(500),
  eventDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Please enter a valid date and time.'),
  locationText: cleanString(2, 200),
  landmark: optionalCleanString(150),
  latitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) ? n : NaN;
    })
    .refine((v) => v === null || (v >= -90 && v <= 90), 'Latitude must be between -90 and 90.'),
  longitude: z
    .union([z.number(), z.string(), z.null(), z.undefined()])
    .optional()
    .transform((v) => {
      if (v === '' || v === null || v === undefined) return null;
      const n = typeof v === 'number' ? v : Number(v);
      return Number.isFinite(n) ? n : NaN;
    })
    .refine((v) => v === null || (v >= -180 && v <= 180), 'Longitude must be between -180 and 180.'),
  privateVerificationDetails: cleanString(6, 1500),
  contactPreference: z.enum(CONTACT_PREFERENCES).default('IN_APP_ONLY'),
});

export const reportUpdateSchema = reportCreateSchema.partial().extend({
  status: z.enum(REPORT_STATUSES).optional(),
});

export const claimCreateSchema = z.object({
  reportId: z.string().min(1, 'Target report is required.'),
  matchId: z.string().optional().nullable(),
});

export const claimAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        qaId: z.string().min(1),
        answer: cleanString(1, 1000),
      })
    )
    .min(1, 'At least one answer is required.'),
});

export const claimReviewSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED', 'NEEDS_MORE_INFO']),
  reviewerNote: cleanString(3, 1000),
});

export const handoverUpdateSchema = z.object({
  suggestedLocation: cleanString(2, 200).optional(),
  scheduledNote: optionalCleanString(500),
  consentToShareContact: z.boolean().optional(),
  markRecovered: z.boolean().optional(),
});

export const handoverPresetSchema = z.object({
  name: cleanString(2, 120),
  address: cleanString(3, 200),
  hours: cleanString(2, 120),
  notes: optionalCleanString(300),
});

// Structured schemas for validating Gemini AI outputs before storing or using them
export const geminiImageAnalysisSchema = z.object({
  summary: z.string().min(3).max(400),
  detectedCategory: z.string().max(80).optional(),
  detectedColors: z.array(z.string().max(40)).max(5).default([]),
  detectedFeatures: z.array(z.string().max(100)).max(8).default([]),
});

export const geminiMatchEvaluationSchema = z.object({
  scoreAdjustment: z.number().min(-15).max(20),
  visualScore: z.number().min(0).max(100).nullable(),
  summary: z.string().min(10).max(500),
  matchingCues: z.array(z.string().max(140)).max(5).default([]),
  discrepancies: z.array(z.string().max(140)).max(5).default([]),
});

export const geminiVerificationQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(8).max(240),
        hintCategory: z.string().min(2).max(80),
      })
    )
    .min(2)
    .max(4),
});

export type GeminiImageAnalysis = z.infer<typeof geminiImageAnalysisSchema>;
export type GeminiMatchEvaluation = z.infer<typeof geminiMatchEvaluationSchema>;
export type GeminiVerificationQuestions = z.infer<
  typeof geminiVerificationQuestionsSchema
>;
