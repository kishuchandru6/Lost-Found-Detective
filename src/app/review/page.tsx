'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Lock,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { EmptyStateIllustration } from '@/components/Graphics';
import { ClaimStatusBadge, ReportTypeBadge } from '@/components/StatusBadge';

interface ReviewClaim {
  id: string;
  status: string;
  claimantName: string;
  reviewerName: string | null;
  reviewerNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  report?: {
    id: string;
    type: string;
    title: string;
    category: string;
    description: string;
    locationText: string;
    privateVerificationDetails?: string;
  };
  verificationQAs: {
    id: string;
    question: string;
    expectedHintRef?: string;
    claimantAnswer: string | null;
  }[];
}

export default function ReviewerQueuePage() {
  const [claims, setClaims] = useState<ReviewClaim[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/claims?scope=queue', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setForbidden(true);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to load reviewer queue.');
      } else {
        setClaims(data.claims ?? []);
      }
    } catch {
      setError('Network error while loading reviewer queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  async function submitDecision(
    claimId: string,
    decision: 'APPROVED' | 'NEEDS_MORE_INFO' | 'REJECTED'
  ) {
    const note = (notes[claimId] || '').trim();
    if (note.length < 3) {
      setError('Please enter a brief reviewer note explaining your decision.');
      return;
    }

    setSubmittingId(claimId);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/claims/${claimId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reviewerNote: note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to record review decision.');
      } else {
        setSuccess(
          `Decision "${decision}" recorded. Claimant has been notified privately.`
        );
        loadQueue();
      }
    } catch {
      setError('Network error while submitting review decision.');
    } finally {
      setSubmittingId(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="rounded-2xl border border-rose-200 bg-white p-8 space-y-4">
          <ShieldAlert className="w-10 h-10 text-rose-600 mx-auto" aria-hidden={true} />
          <h1 className="text-xl font-bold text-slate-900">
            Reviewer Authorization Required
          </h1>
          <p className="text-sm text-slate-600">
            The Reviewer Queue is restricted to authorized <code>REVIEWER</code>{' '}
            accounts. Sign in as <code>reviewer@demo.local</code> to inspect private
            verification answers and approve or reject claims.
          </p>
          <Link
            href="/auth/signin"
            className="inline-block px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
          >
            Sign In as Reviewer
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-7 h-7 text-indigo-700" aria-hidden={true} />
            Human Reviewer Queue
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Compare private verification clues against claimant answers. Every ownership
            approval requires an explicit human decision.
          </p>
        </div>
        <Link
          href="/settings"
          className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          Manage Safe Handover Presets
        </Link>
      </div>

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden={true} />
          {success}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
          {error}
        </div>
      )}

      {claims.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-2">
          <EmptyStateIllustration variant="claims" />
          <h2 className="text-base font-bold text-slate-900">Queue is clear</h2>
          <p className="text-sm text-slate-600">
            No ownership claims have been submitted yet.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {claims.map((claim) => (
            <article
              key={claim.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ClaimStatusBadge status={claim.status} />
                    {claim.report && <ReportTypeBadge type={claim.report.type} />}
                    <span className="text-xs text-slate-500">
                      Claimant: <strong className="text-slate-800">{claim.claimantName}</strong>
                    </span>
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    {claim.report?.title}
                  </h2>
                </div>
                <Link
                  href={`/claims/${claim.id}`}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Open Claim Workspace
                </Link>
              </div>

              {/* Side-by-Side Comparison */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-indigo-950 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden={true} />
                    Private Verification Reference (Hidden from Public)
                  </h3>
                  <p className="text-sm text-indigo-950">
                    {claim.report?.privateVerificationDetails ||
                      'No private reference provided.'}
                  </p>
                  <p className="text-xs text-slate-600 pt-2 border-t border-indigo-200/70">
                    <strong>Public Listing:</strong> {claim.report?.description} (
                    {claim.report?.locationText})
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                    Claimant&apos;s Private Answers
                  </h3>
                  {claim.verificationQAs.map((qa, idx) => (
                    <div key={qa.id} className="space-y-1 text-xs">
                      <p className="font-semibold text-slate-900">
                        Q{idx + 1}: {qa.question}
                      </p>
                      <p className="rounded-lg bg-white border border-slate-200 px-3 py-2 text-slate-800">
                        {qa.claimantAnswer || (
                          <span className="italic text-slate-400">
                            Not answered yet
                          </span>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Decision Controls */}
              {claim.status !== 'RECOVERED' && (
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <label
                      htmlFor={`note-${claim.id}`}
                      className="block text-xs font-semibold text-slate-800 mb-1"
                    >
                      Reviewer Audit Note (Recorded with your decision){' '}
                      <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id={`note-${claim.id}`}
                      type="text"
                      value={notes[claim.id] ?? claim.reviewerNote ?? ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [claim.id]: e.target.value }))
                      }
                      placeholder="e.g., Claimant accurately identified the teal key, fob #904, and compass engraving."
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={submittingId === claim.id}
                      onClick={() => submitDecision(claim.id, 'APPROVED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden={true} />
                      Approve &amp; Unlock Handover
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === claim.id}
                      onClick={() => submitDecision(claim.id, 'NEEDS_MORE_INFO')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50"
                    >
                      <HelpCircle className="w-4 h-4" aria-hidden={true} />
                      Request More Info
                    </button>
                    <button
                      type="button"
                      disabled={submittingId === claim.id}
                      onClick={() => submitDecision(claim.id, 'REJECTED')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold hover:bg-rose-800 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" aria-hidden={true} />
                      Reject Claim
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
