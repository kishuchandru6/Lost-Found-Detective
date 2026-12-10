'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bell,
  PlusCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EmptyStateIllustration } from '@/components/Graphics';
import {
  MatchConfidenceMeter,
  type MatchExplanationView,
} from '@/components/MatchConfidenceMeter';
import {
  ClaimStatusBadge,
  DemoDataBadge,
  ReportStatusBadge,
  ReportTypeBadge,
} from '@/components/StatusBadge';
import {
  WorkflowTimeline,
  type WorkflowEventItem,
} from '@/components/WorkflowTimeline';

interface DashboardReport {
  id: string;
  type: string;
  title: string;
  category: string;
  locationText: string;
  status: string;
  isDemo: boolean;
  eventDate: string;
  workflowEvents: WorkflowEventItem[];
}

interface DashboardMatch {
  id: string;
  score: number;
  analysisMode: string;
  status: string;
  explanation: MatchExplanationView | null;
  lostReport: {
    id: string;
    title: string;
    locationText: string;
    userId: string;
  };
  foundReport: {
    id: string;
    title: string;
    locationText: string;
    userId: string;
  };
}

interface DashboardClaim {
  id: string;
  status: string;
  claimantId: string;
  claimantName: string;
  createdAt: string;
  report?: { id: string; title: string; type: string };
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ id: string; name: string; role: string } | null>(
    null
  );
  const [reports, setReports] = useState<DashboardReport[]>([]);
  const [matches, setMatches] = useState<DashboardMatch[]>([]);
  const [claims, setClaims] = useState<DashboardClaim[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [startingClaimId, setStartingClaimId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      const meData = await meRes.json();
      if (!meData.user) {
        router.push('/auth/signin');
        return;
      }
      setUser(meData.user);

      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports ?? []);
        setMatches(data.matches ?? []);
        setClaims(data.claims ?? []);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function startClaimFromMatch(m: DashboardMatch) {
    if (!user) return;
    const targetReportId =
      m.foundReport.userId !== user.id ? m.foundReport.id : m.lostReport.id;
    setStartingClaimId(m.id);
    try {
      const res = await fetch('/api/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reportId: targetReportId, matchId: m.id }),
      });
      const data = await res.json();
      if (res.ok && data.claim?.id) {
        router.push(`/claims/${data.claim.id}`);
      }
    } finally {
      setStartingClaimId(null);
    }
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10 space-y-6">
        <div className="h-24 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Detective Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Welcome back, {user?.name}. Inspect ranked matches, verification claims, and
            live workflow timelines.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/notifications"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Bell className="w-4 h-4 text-blue-700" aria-hidden={true} />
            Notifications
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[11px] font-bold">
                {unreadCount}
              </span>
            )}
          </Link>
          <Link
            href="/report/new"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
          >
            <PlusCircle className="w-4 h-4" aria-hidden={true} />
            New Report
          </Link>
        </div>
      </div>

      {/* Potential Matches Section */}
      <section aria-labelledby="matches-heading" className="space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-700" aria-hidden={true} />
          <h2 id="matches-heading" className="text-xl font-bold text-slate-900">
            Potential Matches ({matches.length})
          </h2>
        </div>

        {matches.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
            <EmptyStateIllustration variant="matches" />
            <p className="text-sm font-semibold text-slate-900">
              No potential matches yet
            </p>
            <p className="text-xs text-slate-600 max-w-md mx-auto">
              When an opposite-type report matches your item&apos;s attributes, timing, or
              location, it will appear here with a transparent factor breakdown.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <div
                key={m.id}
                id={`match-${m.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                    <div className="space-y-1">
                      <ReportTypeBadge type="LOST" />
                      <Link
                        href={`/items/${m.lostReport.id}`}
                        className="block font-bold text-slate-900 hover:text-blue-800"
                      >
                        {m.lostReport.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {m.lostReport.locationText}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <ReportTypeBadge type="FOUND" />
                      <Link
                        href={`/items/${m.foundReport.id}`}
                        className="block font-bold text-slate-900 hover:text-blue-800"
                      >
                        {m.foundReport.title}
                      </Link>
                      <p className="text-xs text-slate-500">
                        {m.foundReport.locationText}
                      </p>
                    </div>
                  </div>

                  {m.status !== 'RECOVERED' && (
                    <button
                      type="button"
                      onClick={() => startClaimFromMatch(m)}
                      disabled={startingClaimId === m.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 shrink-0"
                    >
                      <ShieldCheck className="w-4 h-4" aria-hidden={true} />
                      {startingClaimId === m.id
                        ? 'Starting...'
                        : 'Verify & Claim Match'}
                    </button>
                  )}
                </div>

                <MatchConfidenceMeter
                  score={m.score}
                  analysisMode={m.analysisMode}
                  explanation={m.explanation}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active Claims & Handovers */}
      <section aria-labelledby="claims-heading" className="space-y-4">
        <h2 id="claims-heading" className="text-xl font-bold text-slate-900">
          Ownership Claims &amp; Handovers ({claims.length})
        </h2>

        {claims.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center space-y-2">
            <EmptyStateIllustration variant="claims" />
            <p className="text-sm text-slate-600">
              No active claims yet. Start a claim from any potential match or item detail page.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {claims.map((c) => (
              <Link
                key={c.id}
                href={`/claims/${c.id}`}
                className="rounded-2xl border border-slate-200 bg-white p-5 flex items-center justify-between gap-4 hover:border-blue-300 transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <ClaimStatusBadge status={c.status} />
                    <span className="text-xs text-slate-500">
                      {c.claimantId === user?.id ? 'Your Claim' : `Claim by ${c.claimantName}`}
                    </span>
                  </div>
                  <p className="font-bold text-slate-900 truncate">
                    {c.report?.title ?? 'Claimed Item'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Submitted {new Date(c.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <ArrowRight className="w-5 h-5 text-blue-700 shrink-0" aria-hidden={true} />
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* My Reports + Workflow Timelines */}
      <section aria-labelledby="reports-heading" className="space-y-4">
        <h2 id="reports-heading" className="text-xl font-bold text-slate-900">
          My Reports ({reports.length})
        </h2>

        {reports.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-slate-900">
              You haven&apos;t filed any reports yet.
            </p>
            <Link
              href="/report/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              <PlusCircle className="w-4 h-4" aria-hidden={true} />
              Report a Lost or Found Item
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <ReportTypeBadge type={rep.type} />
                      <ReportStatusBadge status={rep.status} />
                      {rep.isDemo && <DemoDataBadge />}
                    </div>
                    <Link
                      href={`/items/${rep.id}`}
                      className="text-lg font-bold text-slate-900 hover:text-blue-800 block"
                    >
                      {rep.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      {rep.category} · {rep.locationText} ·{' '}
                      {new Date(rep.eventDate).toLocaleDateString()}
                    </p>
                  </div>
                  <Link
                    href={`/items/${rep.id}`}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    Open Report
                  </Link>
                </div>

                <WorkflowTimeline
                  reportId={rep.id}
                  events={rep.workflowEvents}
                  canRetry={true}
                  onRetried={loadDashboard}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
