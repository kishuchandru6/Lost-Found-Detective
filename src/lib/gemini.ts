import { GoogleGenAI } from '@google/genai';
import {
  geminiImageAnalysisSchema,
  geminiMatchEvaluationSchema,
  geminiVerificationQuestionsSchema,
  type GeminiImageAnalysis,
  type GeminiMatchEvaluation,
  type GeminiVerificationQuestions,
} from './validation';

export interface GeminiClientLike {
  interactions: {
    create: (params: Record<string, unknown>) => Promise<{
      output_text?: string | null;
    }>;
  };
}

let customClientForTesting: GeminiClientLike | null = null;

/**
 * Allows automated tests to inject a deterministic mock Gemini client
 * to verify structured-output parsing and error fallback paths.
 */
export function setGeminiClientForTesting(client: GeminiClientLike | null): void {
  customClientForTesting = client;
}

export function isGeminiConfigured(): boolean {
  if (customClientForTesting) return true;
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
}

function getClient(): GeminiClientLike | null {
  if (customClientForTesting) return customClientForTesting;
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey }) as unknown as GeminiClientLike;
}

function extractJsonText(raw: string | null | undefined): string {
  if (!raw) throw new Error('Empty response from Gemini API.');
  const trimmed = raw.trim();
  // Strip accidental markdown code fences if present
  if (trimmed.startsWith('```')) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return trimmed;
}

/**
 * Analyzes an uploaded item photo using Gemini multimodal Interactions API.
 * Validates the JSON response with Zod before returning.
 */
export async function analyzeItemImageWithGemini(
  imageBase64: string,
  mimeType: string,
  itemTitle: string,
  itemCategory: string
): Promise<GeminiImageAnalysis | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const response = await client.interactions.create({
      model: getGeminiModel(),
      store: false,
      input: [
        {
          type: 'text',
          text: [
            `Analyze this photo of a lost/found item reported as "${itemTitle}" in category "${itemCategory}".`,
            'Return strict JSON with keys: summary (1-2 concise sentences describing visible public features only; omit any personal ID numbers, faces, or sensitive text), detectedCategory, detectedColors (string array), detectedFeatures (string array).',
          ].join(' '),
        },
        {
          type: 'image',
          data: imageBase64,
          mime_type: mimeType,
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            detectedCategory: { type: 'string' },
            detectedColors: { type: 'array', items: { type: 'string' } },
            detectedFeatures: { type: 'array', items: { type: 'string' } },
          },
          required: ['summary'],
        },
      },
    });

    const parsed = JSON.parse(extractJsonText(response.output_text));
    const validated = geminiImageAnalysisSchema.safeParse(parsed);
    if (!validated.success) {
      return null;
    }
    return validated.data;
  } catch {
    return null;
  }
}

export interface MatchCandidateContext {
  lost: {
    title: string;
    category: string;
    description: string;
    color: string | null;
    brand: string | null;
    distinguishingMarks: string | null;
    eventDate: string;
    locationText: string;
    imageSummaries: string[];
  };
  found: {
    title: string;
    category: string;
    description: string;
    color: string | null;
    brand: string | null;
    distinguishingMarks: string | null;
    eventDate: string;
    locationText: string;
    imageSummaries: string[];
  };
  baseScore: number;
}

/**
 * Uses Gemini to refine a candidate match explanation and optional visual score.
 * Never approves ownership; returns a Zod-validated structured assessment or null on failure.
 */
export async function evaluateMatchWithGemini(
  context: MatchCandidateContext
): Promise<GeminiMatchEvaluation | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const response = await client.interactions.create({
      model: getGeminiModel(),
      store: false,
      input: [
        'You are an assistant for a community Lost & Found platform.',
        'Compare the LOST report and FOUND report below using ONLY public attributes.',
        'Do NOT assume missing fields are mismatches. Never claim proof of ownership.',
        'Return strict JSON with: scoreAdjustment (-15 to +20 integer), visualScore (0-100 or null if neither report has image summaries), summary (1-2 clear sentences), matchingCues (up to 5 short strings), discrepancies (up to 5 short strings).',
        `DATA: ${JSON.stringify(context)}`,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scoreAdjustment: { type: 'number' },
            visualScore: { type: ['number', 'null'] },
            summary: { type: 'string' },
            matchingCues: { type: 'array', items: { type: 'string' } },
            discrepancies: { type: 'array', items: { type: 'string' } },
          },
          required: ['scoreAdjustment', 'visualScore', 'summary'],
        },
      },
    });

    const parsed = JSON.parse(extractJsonText(response.output_text));
    const validated = geminiMatchEvaluationSchema.safeParse(parsed);
    if (!validated.success) {
      return null;
    }
    return validated.data;
  } catch {
    return null;
  }
}

/**
 * Generates non-leaking ownership verification questions from private verification details.
 * Strictly forbids including the expected answers in the question text.
 */
export async function generateVerificationQuestionsWithGemini(params: {
  itemTitle: string;
  category: string;
  privateVerificationDetails: string;
}): Promise<GeminiVerificationQuestions | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const response = await client.interactions.create({
      model: getGeminiModel(),
      store: false,
      input: [
        'Generate 2 to 3 concise ownership verification questions for a Lost & Found claimant.',
        'Base the questions on the private verification clues below, WITHOUT revealing, quoting, or hinting at the actual answers in the question text.',
        'Return strict JSON: { "questions": [{ "question": "...", "hintCategory": "short label for reviewer" }] }.',
        `Item: ${params.itemTitle} (${params.category})`,
        `Private clues (DO NOT REVEAL IN QUESTIONS): ${params.privateVerificationDetails}`,
      ].join('\n'),
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  question: { type: 'string' },
                  hintCategory: { type: 'string' },
                },
                required: ['question', 'hintCategory'],
              },
            },
          },
          required: ['questions'],
        },
      },
    });

    const parsed = JSON.parse(extractJsonText(response.output_text));
    const validated = geminiVerificationQuestionsSchema.safeParse(parsed);
    if (!validated.success) {
      return null;
    }
    return validated.data;
  } catch {
    return null;
  }
}
