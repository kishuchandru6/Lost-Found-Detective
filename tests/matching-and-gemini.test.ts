import { afterEach, describe, expect, it } from 'vitest';
import {
  computeDeterministicMatch,
  computeIntelligentMatch,
  type MatchableReport,
} from '@/lib/matching';
import { setGeminiClientForTesting } from '@/lib/gemini';

function makeReport(overrides: Partial<MatchableReport>): MatchableReport {
  return {
    id: 'rep-1',
    type: 'LOST',
    title: 'Sony WH-1000XM5 Wireless Headphones',
    category: 'Electronics',
    description: 'Midnight navy over-ear noise cancelling headphones in soft fabric case.',
    color: 'Navy',
    brand: 'Sony',
    distinguishingMarks: 'Small scuff on left hinge',
    eventDate: new Date('2026-12-08T14:00:00Z'),
    locationText: 'Central Library 2nd Floor Quiet Study Wing',
    landmark: 'North window desks',
    latitude: 37.7793,
    longitude: -122.4192,
    images: [],
    ...overrides,
  };
}

afterEach(() => {
  setGeminiClientForTesting(null);
});

describe('Deterministic matching & missing-data tolerance', () => {
  it('ranks a strongly matching lost/found pair far higher than an unrelated item', () => {
    const lost = makeReport({ id: 'lost-1', type: 'LOST' });
    const strongFound = makeReport({
      id: 'found-1',
      type: 'FOUND',
      title: 'Dark Navy Sony Over-Ear Headphones',
      description: 'Found Sony wireless headphones in fabric case near Central Library study tables.',
      eventDate: new Date('2026-12-08T19:00:00Z'),
      locationText: 'Central Library 2nd Floor Study Commons',
      latitude: 37.7794,
      longitude: -122.4191,
    });
    const unrelatedFound = makeReport({
      id: 'found-2',
      type: 'FOUND',
      title: 'Red Wool Winter Scarf',
      category: 'Clothing',
      description: 'Knitted crimson scarf found on a park trail.',
      color: 'Red',
      brand: 'Uniqlo',
      eventDate: new Date('2026-11-01T10:00:00Z'),
      locationText: 'Harbor Pier South',
      latitude: 37.808,
      longitude: -122.4177,
    });

    const strongResult = computeDeterministicMatch(lost, strongFound);
    const unrelatedResult = computeDeterministicMatch(lost, unrelatedFound);

    expect(strongResult.score).toBeGreaterThanOrEqual(75);
    expect(unrelatedResult.score).toBeLessThan(35);
    expect(strongResult.analysisMode).toBe('FALLBACK');
    expect(strongResult.explanation.factors.visualScore).toBeNull();
    expect(strongResult.explanation.disclaimer).toMatch(/not proof of ownership/i);
    expect(
      strongResult.explanation.limitations.some((l) =>
        l.toLowerCase().includes('visual photo matching is not performed')
      )
    ).toBe(true);
  });

  it('does not penalize missing optional fields (brand, color, coordinates, photos)', () => {
    const lostSparse = makeReport({
      id: 'lost-sparse',
      type: 'LOST',
      color: null,
      brand: null,
      latitude: null,
      longitude: null,
      images: [],
    });
    const foundSparse = makeReport({
      id: 'found-sparse',
      type: 'FOUND',
      title: 'Sony WH-1000XM5 Headphones in Case',
      description: 'Over-ear wireless noise cancelling headphones in soft fabric case.',
      color: null,
      brand: null,
      latitude: null,
      longitude: null,
      images: [],
    });

    const result = computeDeterministicMatch(lostSparse, foundSparse);
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.explanation.discrepancies).toHaveLength(0);
    expect(
      result.explanation.limitations.some((l) => l.includes('without penalty'))
    ).toBe(true);
  });
});

describe('Gemini AI structured output validation & graceful fallback', () => {
  it('uses Zod-validated Gemini structured output when configured and valid', async () => {
    setGeminiClientForTesting({
      interactions: {
        create: async () => ({
          output_text: JSON.stringify({
            scoreAdjustment: 6,
            visualScore: 88,
            summary:
              'Both reports describe navy Sony over-ear headphones in a fabric case near Central Library.',
            matchingCues: ['Matching Sony WH-1000XM5 silhouette in photos'],
            discrepancies: [],
          }),
        }),
      },
    });

    const lost = makeReport({
      type: 'LOST',
      images: [{ aiSummary: 'Navy Sony over-ear headphones in soft gray case' }],
    });
    const found = makeReport({
      type: 'FOUND',
      images: [{ aiSummary: 'Dark blue Sony wireless headphones beside travel case' }],
    });

    const result = await computeIntelligentMatch(lost, found);
    expect(result.analysisMode).toBe('GEMINI');
    expect(result.explanation.factors.visualScore).toBe(88);
    expect(result.explanation.matchingCues).toContain(
      'Matching Sony WH-1000XM5 silhouette in photos'
    );
  });

  it('falls back cleanly to deterministic scoring when Gemini returns malformed JSON', async () => {
    setGeminiClientForTesting({
      interactions: {
        create: async () => ({
          output_text: 'NOT VALID JSON {{{',
        }),
      },
    });

    const lost = makeReport({ type: 'LOST' });
    const found = makeReport({ type: 'FOUND' });

    const result = await computeIntelligentMatch(lost, found);
    expect(result.analysisMode).toBe('FALLBACK');
    expect(result.score).toBeGreaterThanOrEqual(75);
    expect(
      result.explanation.limitations.some((l) =>
        l.toLowerCase().includes('fell back to deterministic')
      )
    ).toBe(true);
  });
});
