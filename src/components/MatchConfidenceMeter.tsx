import React from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { AnalysisModeBadge } from './StatusBadge';

export interface MatchExplanationView {
  summary?: string;
  analysisMode?: string;
  disclaimer?: string;
  factors?: {
    attributeScore: number;
    visualScore: number | null;
    timeScore: number;
    locationScore: number;
  };
  matchingCues?: string[];
  discrepancies?: string[];
  limitations?: string[];
}

function FactorBar({
  label,
  value,
  unavailableText,
}: {
  label: string;
  value: number | null | undefined;
  unavailableText?: string;
}) {
  const isAvailable = typeof value === 'number';
  const clamped = isAvailable ? Math.max(0, Math.min(100, value)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-700">{label}</span>
        <span className="font-semibold text-slate-900">
          {isAvailable ? `${clamped}%` : unavailableText || 'N/A'}
        </span>
      </div>
      <div
        className="w-full h-2 rounded-full bg-slate-200 overflow-hidden"
        role="progressbar"
        aria-label={label}
        aria-valuenow={isAvailable ? clamped : 0}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full transition-all ${
            !isAvailable
              ? 'bg-slate-300'
              : clamped >= 75
                ? 'bg-emerald-600'
                : clamped >= 45
                  ? 'bg-blue-600'
                  : 'bg-amber-500'
          }`}
          style={{ width: isAvailable ? `${clamped}%` : '0%' }}
        />
      </div>
    </div>
  );
}

export function MatchConfidenceMeter({
  score,
  analysisMode,
  explanation,
}: {
  score: number;
  analysisMode: string;
  explanation: MatchExplanationView | null;
}) {
  const clampedScore = Math.max(0, Math.min(100, score));
  const tierLabel =
    clampedScore >= 75
      ? 'Strong Similarity'
      : clampedScore >= 55
        ? 'Moderate Similarity'
        : 'Possible Similarity';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wide font-semibold text-slate-600">
            Similarity Indicator (Not Proof of Ownership)
          </p>
          <div className="flex items-baseline gap-2 mt-0.5">
            <span className="text-2xl font-bold text-slate-900">
              {clampedScore}
              <span className="text-sm font-medium text-slate-500">/100</span>
            </span>
            <span className="text-sm font-semibold text-blue-800">{tierLabel}</span>
          </div>
        </div>
        <AnalysisModeBadge mode={analysisMode} />
      </div>

      {/* Overall Confidence Bar */}
      <div
        className="w-full h-3 rounded-full bg-slate-200 overflow-hidden"
        role="progressbar"
        aria-label="Overall similarity score"
        aria-valuenow={clampedScore}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={`h-full rounded-full ${
            clampedScore >= 75
              ? 'bg-emerald-600'
              : clampedScore >= 55
                ? 'bg-blue-600'
                : 'bg-amber-500'
          }`}
          style={{ width: `${clampedScore}%` }}
        />
      </div>

      {explanation?.summary && (
        <p className="text-sm text-slate-700 leading-relaxed">
          {explanation.summary}
        </p>
      )}

      {/* Factor Breakdown Grid */}
      {explanation?.factors && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <FactorBar
            label="Item Attributes & Text"
            value={explanation.factors.attributeScore}
          />
          <FactorBar
            label="Visual Photo Match"
            value={explanation.factors.visualScore}
            unavailableText={
              analysisMode === 'FALLBACK'
                ? 'Skipped (Fallback Mode)'
                : 'No photos on both'
            }
          />
          <FactorBar
            label="Time Proximity"
            value={explanation.factors.timeScore}
          />
          <FactorBar
            label="Location Proximity"
            value={explanation.factors.locationScore}
          />
        </div>
      )}

      {/* Cues & Discrepancies */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {explanation?.matchingCues && explanation.matchingCues.length > 0 && (
          <div className="space-y-1">
            <p className="font-semibold text-emerald-900 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden={true} />
              Supporting Signals
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
              {explanation.matchingCues.map((cue, i) => (
                <li key={i}>{cue}</li>
              ))}
            </ul>
          </div>
        )}
        {explanation?.discrepancies && explanation.discrepancies.length > 0 && (
          <div className="space-y-1">
            <p className="font-semibold text-amber-900 flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden={true} />
              Differences to Verify
            </p>
            <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
              {explanation.discrepancies.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Explicit Fallback Limitations */}
      {explanation?.limitations && explanation.limitations.length > 0 && (
        <div className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs text-slate-600 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" aria-hidden={true} />
          <div className="space-y-0.5">
            {explanation.limitations.map((lim, i) => (
              <p key={i}>{lim}</p>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
