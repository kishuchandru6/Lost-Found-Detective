export interface IntegrationStatus {
  aiEngine: {
    active: boolean;
    mode: 'GEMINI' | 'FALLBACK';
    label: string;
    model: string | null;
    explanation: string;
  };
  locationService: {
    active: boolean;
    mode: 'GOOGLE_MAPS' | 'MANUAL';
    label: string;
    explanation: string;
  };
  emailDelivery: {
    active: boolean;
    label: string;
    explanation: string;
  };
  storageProvider: {
    active: true;
    provider: 'LOCAL_DISK';
    label: string;
    explanation: string;
  };
}

/**
 * Inspects server environment variables and returns safe, read-only status flags.
 * Never exposes secret keys or credentials.
 */
export function getIntegrationStatus(): IntegrationStatus {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen';
  const hasMaps = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim());
  const hasSmtp = Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_FROM?.trim()
  );

  return {
    aiEngine: {
      active: hasGemini,
      mode: hasGemini ? 'GEMINI' : 'FALLBACK',
      label: hasGemini ? 'Google Gemini Active' : 'Deterministic Fallback Mode',
      model: hasGemini ? geminiModel : null,
      explanation: hasGemini
        ? `Multimodal item analysis, match explanations, and verification question suggestions run server-side via @google/genai (${geminiModel}).`
        : 'GEMINI_API_KEY is not configured. Matching uses deterministic text, attribute, date, and location heuristics; visual photo matching is not performed in fallback mode.',
    },
    locationService: {
      active: hasMaps,
      mode: hasMaps ? 'GOOGLE_MAPS' : 'MANUAL',
      label: hasMaps
        ? 'Google Maps / Places Active'
        : 'Manual Location Input Mode',
      explanation: hasMaps
        ? 'Google Places autocomplete and coordinate pinning are enabled.'
        : 'NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured. Structured manual location and landmark inputs are used instead.',
    },
    emailDelivery: {
      active: hasSmtp,
      label: hasSmtp ? 'SMTP Configured' : 'In-App Notifications Only',
      explanation: hasSmtp
        ? 'Email notifications are enabled alongside persistent in-app alerts.'
        : 'SMTP credentials are not configured. All alerts are delivered reliably via persistent in-app notifications.',
    },
    storageProvider: {
      active: true,
      provider: 'LOCAL_DISK',
      label: 'Local Storage Abstraction',
      explanation:
        'Uploaded photos are stored locally behind a StorageProvider interface with UUID filenames and strict MIME/size checks.',
    },
  };
}
