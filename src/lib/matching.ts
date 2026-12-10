import {
  evaluateMatchWithGemini,
  isGeminiConfigured,
} from './gemini';

export interface MatchableReport {
  id: string;
  type: string;
  title: string;
  category: string;
  description: string;
  color: string | null;
  brand: string | null;
  distinguishingMarks: string | null;
  eventDate: Date;
  locationText: string;
  landmark: string | null;
  latitude: number | null;
  longitude: number | null;
  images?: { aiSummary: string | null }[];
}

export interface MatchExplanation {
  summary: string;
  analysisMode: 'GEMINI' | 'FALLBACK';
  disclaimer: string;
  factors: {
    attributeScore: number;
    visualScore: number | null;
    timeScore: number;
    locationScore: number;
  };
  weightsUsed: {
    attribute: number;
    visual: number;
    time: number;
    location: number;
  };
  matchingCues: string[];
  discrepancies: string[];
  limitations: string[];
}

export interface ComputedMatchResult {
  score: number;
  analysisMode: 'GEMINI' | 'FALLBACK';
  explanation: MatchExplanation;
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'near',
  'from',
  'that',
  'this',
  'have',
  'been',
  'was',
  'were',
  'are',
  'lost',
  'found',
  'item',
  'left',
  'inside',
  'around',
  'about',
  'into',
  'onto',
  'over',
  'under',
  'very',
  'some',
  'just',
]);

export function tokenize(text: string | null | undefined): Set<string> {
  if (!text) return new Set();
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

function tokenOverlapScore(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  // Dice coefficient balances short titles against longer descriptions
  return Math.round(((2 * intersection) / (a.size + b.size)) * 100);
}

function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeTimeProximity(lostDate: Date, foundDate: Date): {
  score: number;
  cue: string | null;
  discrepancy: string | null;
} {
  const diffHours =
    Math.abs(foundDate.getTime() - lostDate.getTime()) / (1000 * 60 * 60);
  const diffDays = diffHours / 24;

  if (diffHours <= 12) {
    return { score: 100, cue: 'Reported within 12 hours of each other', discrepancy: null };
  }
  if (diffHours <= 48) {
    return { score: 88, cue: 'Reported within 2 days of each other', discrepancy: null };
  }
  if (diffDays <= 7) {
    return { score: 72, cue: `Reported within ${Math.ceil(diffDays)} days`, discrepancy: null };
  }
  if (diffDays <= 21) {
    return { score: 50, cue: null, discrepancy: `Dates are ${Math.round(diffDays)} days apart` };
  }
  if (diffDays <= 60) {
    return { score: 25, cue: null, discrepancy: `Dates are ${Math.round(diffDays)} days apart` };
  }
  return { score: 10, cue: null, discrepancy: `Dates are over 2 months apart` };
}

function computeLocationProximity(
  lost: MatchableReport,
  found: MatchableReport
): {
  score: number | null;
  cue: string | null;
  discrepancy: string | null;
} {
  const hasCoords =
    lost.latitude !== null &&
    lost.longitude !== null &&
    found.latitude !== null &&
    found.longitude !== null;

  const lostLocTokens = tokenize(`${lost.locationText} ${lost.landmark ?? ''}`);
  const foundLocTokens = tokenize(`${found.locationText} ${found.landmark ?? ''}`);
  const textScore = tokenOverlapScore(lostLocTokens, foundLocTokens);

  if (hasCoords) {
    const km = haversineKm(
      lost.latitude!,
      lost.longitude!,
      found.latitude!,
      found.longitude!
    );
    let geoScore = 15;
    if (km <= 0.3) geoScore = 100;
    else if (km <= 1) geoScore = 90;
    else if (km <= 3) geoScore = 75;
    else if (km <= 10) geoScore = 50;
    else if (km <= 25) geoScore = 30;

    const combined = Math.round(Math.max(geoScore, textScore * 0.85));
    return {
      score: combined,
      cue: km <= 3 ? `Locations are within ${km.toFixed(1)} km` : textScore >= 50 ? 'Matching area/landmark keywords' : null,
      discrepancy: km > 10 && textScore < 30 ? `Locations are ~${Math.round(km)} km apart` : null,
    };
  }

  if (lostLocTokens.size === 0 || foundLocTokens.size === 0) {
    // Missing location text -> neutral, do not penalize
    return { score: null, cue: null, discrepancy: null };
  }

  return {
    score: textScore,
    cue: textScore >= 40 ? 'Overlapping location or landmark details' : null,
    discrepancy: textScore < 15 ? 'Different reported locations' : null,
  };
}

/**
 * Deterministic matching scorer with missing-data tolerance.
 * Dynamically redistributes weights when optional attributes (brand, color, images, coordinates)
 * are absent so missing data is never treated as a mismatch.
 */
export function computeDeterministicMatch(
  lost: MatchableReport,
  found: MatchableReport
): ComputedMatchResult {
  const matchingCues: string[] = [];
  const discrepancies: string[] = [];
  const limitations: string[] = [
    'Deterministic Fallback Mode: visual photo matching is not performed without Gemini AI.',
  ];

  // 1. Attribute & text similarity (with missing-data tolerance for optional brand/color)
  const subComponents: { score: number; weight: number }[] = [];

  // Category (always present)
  const sameCategory =
    lost.category.toLowerCase() === found.category.toLowerCase();
  if (sameCategory) {
    subComponents.push({ score: 100, weight: 0.3 });
    matchingCues.push(`Same category (${lost.category})`);
  } else {
    subComponents.push({ score: 15, weight: 0.3 });
    discrepancies.push(`Different categories (${lost.category} vs ${found.category})`);
  }

  // Title + Description + Distinguishing marks text overlap
  const lostText = tokenize(
    `${lost.title} ${lost.description} ${lost.distinguishingMarks ?? ''}`
  );
  const foundText = tokenize(
    `${found.title} ${found.description} ${found.distinguishingMarks ?? ''}`
  );
  const textOverlap = tokenOverlapScore(lostText, foundText);
  subComponents.push({ score: textOverlap, weight: 0.4 });
  if (textOverlap >= 35) {
    matchingCues.push('Strong description & title keyword overlap');
  }

  // Optional Color (only weighted if BOTH reports provide color)
  if (lost.color && found.color) {
    const colorOverlap = tokenOverlapScore(
      tokenize(lost.color),
      tokenize(found.color)
    );
    const exactColor =
      lost.color.trim().toLowerCase() === found.color.trim().toLowerCase();
    const colorScore = exactColor ? 100 : colorOverlap;
    subComponents.push({ score: colorScore, weight: 0.15 });
    if (colorScore >= 70) {
      matchingCues.push(`Matching color (${lost.color})`);
    } else if (colorScore < 20) {
      discrepancies.push(`Color differs (${lost.color} vs ${found.color})`);
    }
  } else {
    limitations.push('Color not provided on both reports; weight redistributed without penalty.');
  }

  // Optional Brand (only weighted if BOTH reports provide brand)
  if (lost.brand && found.brand) {
    const exactBrand =
      lost.brand.trim().toLowerCase() === found.brand.trim().toLowerCase();
    const brandOverlap = tokenOverlapScore(
      tokenize(lost.brand),
      tokenize(found.brand)
    );
    const brandScore = exactBrand ? 100 : brandOverlap;
    subComponents.push({ score: brandScore, weight: 0.15 });
    if (brandScore >= 70) {
      matchingCues.push(`Matching brand (${lost.brand})`);
    } else if (brandScore < 20) {
      discrepancies.push(`Brand differs (${lost.brand} vs ${found.brand})`);
    }
  } else {
    limitations.push('Brand not provided on both reports; weight redistributed without penalty.');
  }

  const totalAttrWeight = subComponents.reduce((acc, c) => acc + c.weight, 0);
  const attributeScore = Math.round(
    subComponents.reduce((acc, c) => acc + c.score * (c.weight / totalAttrWeight), 0)
  );

  // 2. Time proximity
  const timeRes = computeTimeProximity(lost.eventDate, found.eventDate);
  if (timeRes.cue) matchingCues.push(timeRes.cue);
  if (timeRes.discrepancy) discrepancies.push(timeRes.discrepancy);

  // 3. Location proximity
  const locRes = computeLocationProximity(lost, found);
  if (locRes.cue) matchingCues.push(locRes.cue);
  if (locRes.discrepancy) discrepancies.push(locRes.discrepancy);

  // Dynamic top-level weight redistribution (no visual score in deterministic mode)
  let attrWeight = 0.55;
  let timeWeight = 0.2;
  let locWeight = locRes.score !== null ? 0.25 : 0;

  const weightSum = attrWeight + timeWeight + locWeight;
  attrWeight = Number((attrWeight / weightSum).toFixed(2));
  timeWeight = Number((timeWeight / weightSum).toFixed(2));
  locWeight = Number((1 - attrWeight - timeWeight).toFixed(2));

  const finalScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        attributeScore * attrWeight +
          timeRes.score * timeWeight +
          (locRes.score ?? 0) * locWeight
      )
    )
  );

  const summary =
    matchingCues.length > 0
      ? `Potential match (${finalScore}/100) based on ${matchingCues.slice(0, 3).join('; ')}.`
      : `Low-to-moderate similarity (${finalScore}/100) based on text, timing, and location signals.`;

  return {
    score: finalScore,
    analysisMode: 'FALLBACK',
    explanation: {
      summary,
      analysisMode: 'FALLBACK',
      disclaimer:
        'Similarity indicator only — not proof of ownership. Human verification is required before recovery.',
      factors: {
        attributeScore,
        visualScore: null,
        timeScore: timeRes.score,
        locationScore: locRes.score ?? 0,
      },
      weightsUsed: {
        attribute: attrWeight,
        visual: 0,
        time: timeWeight,
        location: locWeight,
      },
      matchingCues,
      discrepancies,
      limitations,
    },
  };
}

/**
 * Computes a match score using deterministic baseline + optional Gemini AI refinement.
 * Falls back cleanly and transparently when Gemini is unconfigured or errors out.
 */
export async function computeIntelligentMatch(
  lost: MatchableReport,
  found: MatchableReport
): Promise<ComputedMatchResult> {
  const baseline = computeDeterministicMatch(lost, found);

  if (!isGeminiConfigured()) {
    return baseline;
  }

  const lostImageSummaries = (lost.images ?? [])
    .map((i) => i.aiSummary)
    .filter((s): s is string => Boolean(s));
  const foundImageSummaries = (found.images ?? [])
    .map((i) => i.aiSummary)
    .filter((s): s is string => Boolean(s));

  const aiEval = await evaluateMatchWithGemini({
    lost: {
      title: lost.title,
      category: lost.category,
      description: lost.description,
      color: lost.color,
      brand: lost.brand,
      distinguishingMarks: lost.distinguishingMarks,
      eventDate: lost.eventDate.toISOString(),
      locationText: lost.locationText,
      imageSummaries: lostImageSummaries,
    },
    found: {
      title: found.title,
      category: found.category,
      description: found.description,
      color: found.color,
      brand: found.brand,
      distinguishingMarks: found.distinguishingMarks,
      eventDate: found.eventDate.toISOString(),
      locationText: found.locationText,
      imageSummaries: foundImageSummaries,
    },
    baseScore: baseline.score,
  });

  if (!aiEval) {
    return {
      ...baseline,
      explanation: {
        ...baseline.explanation,
        limitations: [
          ...baseline.explanation.limitations,
          'Gemini AI call did not return a valid structured response; fell back to deterministic scoring.',
        ],
      },
    };
  }

  const hasVisual = aiEval.visualScore !== null;
  const adjustedScore = Math.max(
    0,
    Math.min(100, Math.round(baseline.score + aiEval.scoreAdjustment))
  );

  const mergedCues = Array.from(
    new Set([...aiEval.matchingCues, ...baseline.explanation.matchingCues])
  ).slice(0, 6);
  const mergedDiscrepancies = Array.from(
    new Set([...aiEval.discrepancies, ...baseline.explanation.discrepancies])
  ).slice(0, 6);

  const limitations: string[] = [];
  if (!hasVisual) {
    limitations.push(
      'One or both reports lacked analyzed photos; visual similarity was omitted without penalty.'
    );
  }

  return {
    score: adjustedScore,
    analysisMode: 'GEMINI',
    explanation: {
      summary: aiEval.summary,
      analysisMode: 'GEMINI',
      disclaimer:
        'Similarity indicator only — not proof of ownership. Human verification is required before recovery.',
      factors: {
        attributeScore: baseline.explanation.factors.attributeScore,
        visualScore: aiEval.visualScore,
        timeScore: baseline.explanation.factors.timeScore,
        locationScore: baseline.explanation.factors.locationScore,
      },
      weightsUsed: hasVisual
        ? { attribute: 0.4, visual: 0.25, time: 0.15, location: 0.2 }
        : baseline.explanation.weightsUsed,
      matchingCues: mergedCues,
      discrepancies: mergedDiscrepancies,
      limitations,
    },
  };
}
