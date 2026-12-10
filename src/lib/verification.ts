import {
  generateVerificationQuestionsWithGemini,
  isGeminiConfigured,
} from './gemini';

export interface GeneratedQuestion {
  question: string;
  expectedHintRef: string;
}

/**
 * Generates non-leaking ownership verification questions based on private details.
 * Zero-Leak Guarantee: expectedHintRef is stored for REVIEWER eyes only and never
 * copied into the question text itself.
 */
export async function generateVerificationQuestions(params: {
  itemTitle: string;
  category: string;
  privateVerificationDetails: string;
}): Promise<{ questions: GeneratedQuestion[]; mode: 'GEMINI' | 'FALLBACK' }> {
  const details = params.privateVerificationDetails.trim();

  if (isGeminiConfigured()) {
    const aiResult = await generateVerificationQuestionsWithGemini({
      itemTitle: params.itemTitle,
      category: params.category,
      privateVerificationDetails: details,
    });

    if (aiResult && aiResult.questions.length >= 2) {
      // Extra safety guard: ensure no long substring of the private details leaked verbatim
      const lowerDetails = details.toLowerCase();
      const safeQuestions = aiResult.questions.filter((q) => {
        const words = lowerDetails.split(/\s+/).filter((w) => w.length >= 6);
        const qLower = q.question.toLowerCase();
        const leakedCount = words.filter((w) => qLower.includes(w)).length;
        return leakedCount < 3;
      });

      if (safeQuestions.length >= 2) {
        return {
          mode: 'GEMINI',
          questions: safeQuestions.map((q) => ({
            question: q.question,
            expectedHintRef: `[${q.hintCategory}] Reference clue: ${details}`,
          })),
        };
      }
    }
  }

  // Deterministic rule-based fallback questions tailored to category & clue keywords
  // without ever repeating the private clue content in the question string.
  const lower = details.toLowerCase();
  const questions: GeneratedQuestion[] = [];

  if (
    params.category === 'Electronics' ||
    /serial|wallpaper|lock|screen|sticker|case|engraving/i.test(lower)
  ) {
    questions.push({
      question:
        'Describe any lock-screen image, case markings, stickers, or partial serial/model identifier on the device.',
      expectedHintRef: `Compare against private clue: ${details}`,
    });
  }

  if (
    params.category === 'Wallet & ID' ||
    params.category === 'Bags & Luggage' ||
    /pocket|inside|card|cash|zipper|compartment|contents|keychain/i.test(lower)
  ) {
    questions.push({
      question:
        'What specific non-public items, cards, or contents were inside the pockets or compartments?',
      expectedHintRef: `Compare against private clue: ${details}`,
    });
  }

  if (
    params.category === 'Keys' ||
    /key|fob|charm|tag|ring/i.test(lower)
  ) {
    questions.push({
      question:
        'How many keys are on the ring, and what specific keychain, fob, or tag is attached?',
      expectedHintRef: `Compare against private clue: ${details}`,
    });
  }

  if (questions.length < 2) {
    questions.push({
      question:
        'Describe a unique hidden mark, engraving, wear pattern, or private detail that is not visible in the public listing.',
      expectedHintRef: `Compare against private clue: ${details}`,
    });
  }

  questions.push({
    question:
      'Provide any additional context about when and exactly where you last had or spotted the item to help the reviewer confirm ownership.',
    expectedHintRef: `Cross-check timeline/location context with private clue: ${details}`,
  });

  return {
    mode: 'FALLBACK',
    questions: questions.slice(0, 3),
  };
}
