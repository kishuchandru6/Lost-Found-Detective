'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  Lock,
  MapPin,
  ShieldCheck,
  Tag,
  XCircle,
} from 'lucide-react';
import {
  DemoDataBadge,
  ReportStatusBadge,
  ReportTypeBadge,
} from '@/components/StatusBadge';
import {
  MatchConfidenceMeter,
  type MatchExplanationView,
} from '@/components/MatchConfidenceMeter';
import {
  WorkflowTimeline,
  type WorkflowEventItem,
} from '@/components/WorkflowTimeline';

interface ReportDetail {
  id: string;
  type: string;
  title: string;
  category: string;
  description: string;
  color: string | null;
  brand: string | null;
  distinguishingMarks: string | null;
  eventDate: string;
  locationText: string;
  landmark: string | null;
  status: string;
  isDemo: boolean;
  userId: string;
  reporterName: string;
  canEdit: boolean;
  privateVerificationDetails?: string;
  images: { id: string; url: string; aiSummary: string | null }[];
}

interface MatchItem {
  id: string;
  score: number;
  analysisMode: string;
  status: string;
  explanation: MatchExplanationView | null;
  lostReport?: ReportDetail;
  foundReport?: ReportDetail;
}

export default function ItemDetailPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const reportId = params.id;

  const [report, setReport] = useState<ReportDetail | null>(null);
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [workflowEvents, setWorkflowEvents] = useState<WorkflowEventItem[]>([]);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    role: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit mode
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Claim action
  const [claiming, setClaiming] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(
    searchParams.get('created') === '1'
      ? 'Report created! The agentic detective workflow has analyzed your item and checked for opposite-type matches.'
      : null
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, repRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch(`/api/reports/${reportId}`, { cache: 'no-store' }),
      ]);
      const meData = await meRes.json();
      setCurrentUser(meData.user ?? null);

      const repData = await repRes.json();
      if (!repRes.ok) {
        setError(repData.error || 'Report not found.');
      } else {
        setReport(repData.report);
        setMatches(repData.matches ?? []);
        setWorkflowEvents(repData.workflowEvents ?? []);
        setEditTitle(repData.report.title);
        setEditDesc(repData.report.description);
        setEditLocation(repData.report.locationText);
      }
    } catch {
      setError('Unable to load report details.');
    } finally {
      setLoading(false);
    }
  }, [reportId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleStartClaim(targetReportId: string, matchId?: string) {
    if (!currentUser) {
      router.push('/auth/signin');
      return;
    }
    setClaiming(true);
    setError(null);
    try {
      const res = await fetch('/api/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportId: targetReportId,
          matchId: matchId ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to start ownership claim.');
      } else {
        router.push(`/claims/${data.claim.id}`);
      }
    } catch {
      setError('Network error while starting claim.');
    } finally {
      setClaiming(false);
    }
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    setSavingEdit(true);
    setError(null);
    try {
      const res = await fetch(`/api/reports/${reportId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          locationText: editLocation,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to save changes.');
      } else {
        setEditing(false);
        setActionMsg('Report updated and re-checked for matches.');
        loadData();
      }
    } catch {
      setError('Network error while updating report.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleCloseReport() {
    const res = await fetch(`/api/reports/${reportId}`, { method: 'DELETE' });
    if (res.ok) {
      setActionMsg('Report closed.');
      loadData();
    }
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-64 rounded-2xl border border-slate-200 bg-white animate-pulse" />
      </div>
    );
  }

  if (error && !report) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-10 h-10 text-rose-600 mx-auto" aria-hidden={true} />
        <h1 className="text-xl font-bold text-slate-900">{error}</h1>
        <Link
          href="/browse"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden={true} />
          Back to Browse
        </Link>
      </div>
    );
  }

  if (!report) return null;

  const canClaim =
    report.status !== 'RECOVERED' &&
    report.status !== 'CLOSED' &&
    (!currentUser || currentUser.id !== report.userId);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link
        href="/browse"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden={true} />
        Back to listings
      </Link>

      {actionMsg && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden={true} />
          {actionMsg}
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

      {/* Main Public Card */}
      <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <ReportTypeBadge type={report.type} />
              <ReportStatusBadge status={report.status} />
              {report.isDemo && <DemoDataBadge />}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
              {report.title}
            </h1>
            <p className="text-xs text-slate-500">
              Reported by <strong className="text-slate-700">{report.reporterName}</strong>{' '}
              · Category: <strong className="text-slate-700">{report.category}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {report.canEdit && report.status !== 'CLOSED' && report.status !== 'RECOVERED' && (
              <>
                <button
                  type="button"
                  onClick={() => setEditing(!editing)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden={true} />
                  {editing ? 'Cancel Edit' : 'Edit Report'}
                </button>
                <button
                  type="button"
                  onClick={handleCloseReport}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                >
                  <XCircle className="w-3.5 h-3.5" aria-hidden={true} />
                  Close Report
                </button>
              </>
            )}

            {canClaim && (
              <button
                type="button"
                onClick={() => handleStartClaim(report.id)}
                disabled={claiming}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden={true} />
                {claiming
                  ? 'Preparing Verification...'
                  : report.type === 'FOUND'
                    ? 'Claim This Item'
                    : 'Submit Ownership / Match Claim'}
              </button>
            )}
          </div>
        </div>

        {/* Inline Edit Form (Owner Only) */}
        {editing && (
          <form
            onSubmit={handleSaveEdit}
            className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3"
          >
            <h2 className="text-sm font-bold text-slate-900">Edit Report Details</h2>
            <div>
              <label htmlFor="edit-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Title
              </label>
              <input
                id="edit-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                Description
              </label>
              <textarea
                id="edit-desc"
                rows={3}
                required
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="edit-loc" className="block text-xs font-semibold text-slate-700 mb-1">
                Location
              </label>
              <input
                id="edit-loc"
                type="text"
                required
                value={editLocation}
                onChange={(e) => setEditLocation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        )}

        {/* Photos */}
        {report.images.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {report.images.map((img, i) => (
              <figure
                key={img.id}
                className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50"
              >
                <img
                  src={img.url}
                  alt={`Uploaded photo ${i + 1} of ${report.title}`}
                  className="w-full max-h-72 object-cover"
                />
                {img.aiSummary && (
                  <figcaption className="px-3 py-2 text-xs text-slate-600 bg-white border-t border-slate-100">
                    <strong>Gemini Visual Cue:</strong> {img.aiSummary}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        {/* Public Description & Metadata */}
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">Description</h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {report.description}
            </p>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <dt className="text-xs font-medium text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" aria-hidden={true} />
                Location
              </dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">
                {report.locationText}
                {report.landmark && (
                  <span className="block text-xs font-normal text-slate-600">
                    Landmark: {report.landmark}
                  </span>
                )}
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <dt className="text-xs font-medium text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" aria-hidden={true} />
                Date &amp; Time
              </dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">
                {new Date(report.eventDate).toLocaleString()}
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <dt className="text-xs font-medium text-slate-500 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5" aria-hidden={true} />
                Color &amp; Brand
              </dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">
                {[report.color, report.brand].filter(Boolean).join(' · ') || 'Not specified'}
              </dd>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <dt className="text-xs font-medium text-slate-500">
                Distinguishing Marks
              </dt>
              <dd className="text-sm font-semibold text-slate-900 mt-1">
                {report.distinguishingMarks || 'None listed publicly'}
              </dd>
            </div>
          </dl>

          {/* Private details shown ONLY to owner or reviewer */}
          {report.privateVerificationDetails && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-1">
              <p className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" aria-hidden={true} />
                Private Verification Clues (Visible only to you &amp; authorized reviewers)
              </p>
              <p className="text-sm text-indigo-900">
                {report.privateVerificationDetails}
              </p>
            </div>
          )}
        </div>
      </article>

      {/* Potential Matches (Visible to Owner / Reviewer) */}
      {matches.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900">
            Potential Matches ({matches.length})
          </h2>
          {matches.map((m) => {
            const counterpart =
              report.type === 'LOST' ? m.foundReport : m.lostReport;
            return (
              <div
                key={m.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      {counterpart && <ReportTypeBadge type={counterpart.type} />}
                      <Link
                        href={`/items/${counterpart?.id}`}
                        className="text-base font-bold text-blue-800 hover:underline"
                      >
                        {counterpart?.title}
                      </Link>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {counterpart?.locationText} ·{' '}
                      {counterpart &&
                        new Date(counterpart.eventDate).toLocaleDateString()}
                    </p>
                  </div>
                  {counterpart && currentUser?.id !== counterpart.userId && (
                    <button
                      type="button"
                      onClick={() => handleStartClaim(counterpart.id, m.id)}
                      disabled={claiming}
                      className="px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                    >
                      Submit Ownership Claim
                    </button>
                  )}
                </div>

                <MatchConfidenceMeter
                  score={m.score}
                  analysisMode={m.analysisMode}
                  explanation={m.explanation}
                />
              </div>
            );
          })}
        </section>
      )}

      {/* Agentic Workflow Timeline */}
      <WorkflowTimeline
        reportId={report.id}
        events={workflowEvents}
        canRetry={Boolean(
          currentUser &&
            (currentUser.id === report.userId || currentUser.role === 'REVIEWER')
        )}
        onRetried={loadData}
      />
    </div>
  );
}
