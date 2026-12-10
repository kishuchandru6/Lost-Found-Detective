'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Handshake,
  Lock,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { ClaimStatusBadge, ReportTypeBadge } from '@/components/StatusBadge';

interface VerificationQAItem {
  id: string;
  question: string;
  claimantAnswer: string | null;
  expectedHintRef?: string;
}

interface HandoverData {
  id: string;
  suggestedLocation: string;
  scheduledNote: string | null;
  contactShared: boolean;
  claimantConsent: boolean;
  ownerConsent: boolean;
  status: string;
  recoveredAt: string | null;
  sharedContacts: {
    claimant: { id: string; name: string; email: string; phoneNumber: string | null } | null;
    owner: { id: string; name: string; email: string; phoneNumber: string | null } | null;
  } | null;
}

interface ClaimDetail {
  id: string;
  status: string;
  claimantId: string;
  claimantName: string;
  reviewerName: string | null;
  reviewerNote: string | null;
  reviewedAt: string | null;
  report?: {
    id: string;
    type: string;
    title: string;
    locationText: string;
    status: string;
  };
  verificationQAs: VerificationQAItem[];
  handover: HandoverData | null;
}

interface Preset {
  id: string;
  name: string;
  address: string;
  hours: string;
}

export default function ClaimWorkspacePage() {
  const params = useParams<{ id: string }>();
  const claimId = params.id;

  const [claim, setClaim] = useState<ClaimDetail | null>(null);
  const [roleInClaim, setRoleInClaim] = useState<string>('');
  const [presets, setPresets] = useState<Preset[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  // Handover form state
  const [selectedLocation, setSelectedLocation] = useState('');
  const [scheduledNote, setScheduledNote] = useState('');
  const [consentContact, setConsentContact] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadClaim = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/claims/${claimId}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to load claim.');
      } else {
        setClaim(data.claim);
        setRoleInClaim(data.roleInClaim);
        setPresets(data.presets ?? []);

        const initialAnswers: Record<string, string> = {};
        for (const qa of data.claim.verificationQAs ?? []) {
          initialAnswers[qa.id] = qa.claimantAnswer ?? '';
        }
        setAnswers(initialAnswers);

        if (data.claim.handover) {
          setSelectedLocation(data.claim.handover.suggestedLocation || '');
          setScheduledNote(data.claim.handover.scheduledNote || '');
          setConsentContact(
            data.roleInClaim === 'CLAIMANT'
              ? data.claim.handover.claimantConsent
              : data.claim.handover.ownerConsent
          );
        }
      }
    } catch {
      setError('Network error while loading claim.');
    } finally {
      setLoading(false);
    }
  }, [claimId]);

  useEffect(() => {
    loadClaim();
  }, [loadClaim]);

  async function handleSubmitAnswers(e: React.FormEvent) {
    e.preventDefault();
    if (!claim) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload = {
        answers: claim.verificationQAs.map((qa) => ({
          qaId: qa.id,
          answer: (answers[qa.id] || '').trim(),
        })),
      };
      const res = await fetch(`/api/claims/${claim.id}/answers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Please answer all verification questions.');
      } else {
        setSuccessMsg(
          'Your private verification answers were submitted! An authorized human reviewer has been notified.'
        );
        loadClaim();
      }
    } catch {
      setError('Network error while submitting answers.');
    } finally {
      setSaving(false);
    }
  }

  async function handleHandoverUpdate(markRecovered = false) {
    if (!claim) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch(`/api/claims/${claim.id}/handover`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          suggestedLocation: selectedLocation,
          scheduledNote,
          consentToShareContact: consentContact,
          markRecovered,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update handover.');
      } else {
        setSuccessMsg(
          markRecovered
            ? 'Item marked as RECOVERED! Both linked reports have been updated.'
            : 'Safe handover plan updated and other participant notified.'
        );
        loadClaim();
      }
    } catch {
      setError('Network error while updating handover.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (error && !claim) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" aria-hidden={true} />
        <h1 className="text-xl font-bold text-slate-900">{error}</h1>
        <Link href="/dashboard" className="text-sm font-semibold text-blue-700 hover:underline">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (!claim) return null;

  const canAnswer =
    roleInClaim === 'CLAIMANT' &&
    (claim.status === 'PENDING' || claim.status === 'NEEDS_MORE_INFO');
  const handoverUnlocked =
    claim.status === 'APPROVED' || claim.status === 'RECOVERED';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden={true} />
        Back to Dashboard
      </Link>

      {/* Claim Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <ClaimStatusBadge status={claim.status} />
            {claim.report && <ReportTypeBadge type={claim.report.type} />}
          </div>
          <span className="text-xs font-medium text-slate-500">
            Your role: <strong className="text-slate-800">{roleInClaim}</strong>
          </span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900">
          Ownership Verification: {claim.report?.title}
        </h1>
        <p className="text-xs text-slate-600">
          All claims require human reviewer confirmation. AI similarity scores never
          auto-approve ownership.
        </p>

        {claim.reviewerNote && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800">
            <p className="text-xs font-bold text-blue-950">
              Reviewer Decision Note ({claim.reviewerName ?? 'Reviewer'})
            </p>
            <p className="mt-1">{claim.reviewerNote}</p>
          </div>
        )}
      </div>

      {successMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden={true} />
          {successMsg}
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

      {/* Private Verification Questions */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden={true} />
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Private Ownership Verification Questions
            </h2>
            <p className="text-xs text-slate-600">
              Answers are submitted privately to authorized human reviewers and never
              posted publicly.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmitAnswers} className="space-y-4">
          {claim.verificationQAs.map((qa, idx) => (
            <div key={qa.id} className="space-y-1.5">
              <label
                htmlFor={`qa-${qa.id}`}
                className="block text-sm font-semibold text-slate-900"
              >
                {idx + 1}. {qa.question}
              </label>
              {canAnswer ? (
                <textarea
                  id={`qa-${qa.id}`}
                  rows={3}
                  required
                  value={answers[qa.id] ?? ''}
                  onChange={(e) =>
                    setAnswers((prev) => ({ ...prev, [qa.id]: e.target.value }))
                  }
                  placeholder="Enter your private verification answer..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              ) : (
                <p className="rounded-lg bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700">
                  {qa.claimantAnswer || 'Awaiting claimant response.'}
                </p>
              )}
            </div>
          ))}

          {canAnswer && (
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Submitting Privately...' : 'Submit Private Verification Answers'}
            </button>
          )}
        </form>
      </section>

      {/* Safe Handover Workspace (Unlocked Only After Human Approval) */}
      {handoverUnlocked && claim.handover && (
        <section className="rounded-2xl border-2 border-emerald-200 bg-white p-6 space-y-5">
          <div className="flex items-start gap-3">
            <Handshake className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" aria-hidden={true} />
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Safe Public Handover &amp; Recovery Workspace
              </h2>
              <p className="text-xs text-slate-600">
                Choose a staffed public location, optionally consent to share contact
                info, and confirm once the item is safely returned.
              </p>
            </div>
          </div>

          {claim.status === 'RECOVERED' ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-950 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden={true} />
                Recovery Completed
              </p>
              <p>
                Handover location: <strong>{claim.handover.suggestedLocation}</strong>
              </p>
              {claim.handover.recoveredAt && (
                <p className="text-xs text-emerald-800">
                  Confirmed on {new Date(claim.handover.recoveredAt).toLocaleString()}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="handover-location"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Suggested Safe Public Meeting Location
                </label>
                <select
                  id="handover-location"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  {presets.map((p) => (
                    <option key={p.id} value={`${p.name} — ${p.address}`}>
                      {p.name} ({p.address} · {p.hours})
                    </option>
                  ))}
                  {!presets.some(
                    (p) => `${p.name} — ${p.address}` === selectedLocation
                  ) &&
                    selectedLocation && (
                      <option value={selectedLocation}>{selectedLocation}</option>
                    )}
                </select>
              </div>

              <div>
                <label
                  htmlFor="scheduled-note"
                  className="block text-sm font-semibold text-slate-900 mb-1"
                >
                  Proposed Time Window / Coordination Note
                </label>
                <textarea
                  id="scheduled-note"
                  rows={2}
                  value={scheduledNote}
                  onChange={(e) => setScheduledNote(e.target.value)}
                  placeholder="e.g., Tomorrow between 2:00 PM and 4:00 PM at the front circulation desk."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentContact}
                  onChange={(e) => setConsentContact(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-xs text-slate-700">
                  <strong className="text-slate-900 block">
                    Explicit Contact Sharing Consent (Optional)
                  </strong>
                  Share my email and phone number with the other verified participant ONLY
                  if they also enable this toggle.
                </span>
              </label>

              {claim.handover.sharedContacts ? (
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs text-blue-950 space-y-2">
                  <p className="font-bold flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" aria-hidden={true} />
                    Mutual Contact Sharing Unlocked
                  </p>
                  {claim.handover.sharedContacts.claimant && (
                    <div className="space-y-0.5">
                      <p>
                        <strong>Claimant:</strong> {claim.handover.sharedContacts.claimant.name}{' '}
                        <span className="text-slate-500 font-mono">
                          (ID: {claim.handover.sharedContacts.claimant.id})
                        </span>
                      </p>
                      <p className="flex flex-wrap gap-3">
                        <a
                          href={`mailto:${claim.handover.sharedContacts.claimant.email}`}
                          className="text-blue-800 underline font-semibold"
                        >
                          Email: {claim.handover.sharedContacts.claimant.email}
                        </a>
                        {claim.handover.sharedContacts.claimant.phoneNumber && (
                          <a
                            href={`tel:${claim.handover.sharedContacts.claimant.phoneNumber.replace(/[^\d+]/g, '')}`}
                            className="text-emerald-800 underline font-semibold"
                          >
                            Phone: {claim.handover.sharedContacts.claimant.phoneNumber}
                          </a>
                        )}
                      </p>
                    </div>
                  )}
                  {claim.handover.sharedContacts.owner && (
                    <div className="space-y-0.5 pt-1 border-t border-blue-200/70">
                      <p>
                        <strong>Reporter:</strong> {claim.handover.sharedContacts.owner.name}{' '}
                        <span className="text-slate-500 font-mono">
                          (ID: {claim.handover.sharedContacts.owner.id})
                        </span>
                      </p>
                      <p className="flex flex-wrap gap-3">
                        <a
                          href={`mailto:${claim.handover.sharedContacts.owner.email}`}
                          className="text-blue-800 underline font-semibold"
                        >
                          Email: {claim.handover.sharedContacts.owner.email}
                        </a>
                        {claim.handover.sharedContacts.owner.phoneNumber && (
                          <a
                            href={`tel:${claim.handover.sharedContacts.owner.phoneNumber.replace(/[^\d+]/g, '')}`}
                            className="text-emerald-800 underline font-semibold"
                          >
                            Phone: {claim.handover.sharedContacts.owner.phoneNumber}
                          </a>
                        )}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" aria-hidden={true} />
                  Personal email and phone number remain hidden unless both participants consent.
                </p>
              )}

              {(roleInClaim === 'CLAIMANT' || roleInClaim === 'REPORT_OWNER') && (
                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => handleHandoverUpdate(false)}
                    disabled={saving}
                    className="px-4 py-2.5 rounded-xl border border-blue-300 bg-blue-50 text-blue-900 text-sm font-semibold hover:bg-blue-100 disabled:opacity-50"
                  >
                    Save Handover Plan
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHandoverUpdate(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden={true} />
                    Mark as Recovered
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
