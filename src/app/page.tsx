import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  MapPin,
  PlusCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { prisma } from '@/lib/db';
import { getIntegrationStatus } from '@/lib/env';
import { HeroDetectiveIllustration } from '@/components/Graphics';
import {
  AnalysisModeBadge,
  DemoDataBadge,
  ReportStatusBadge,
  ReportTypeBadge,
} from '@/components/StatusBadge';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  let totalReports = 0;
  let totalMatches = 0;
  let recoveredCount = 0;
  let recentReports: Awaited<
    ReturnType<
      typeof prisma.report.findMany<{
        include: { images: true; user: { select: { name: true } } };
      }>
    >
  > = [];
  let dbUnavailable = false;

  try {
    [totalReports, totalMatches, recoveredCount, recentReports] =
      await Promise.all([
        prisma.report.count(),
        prisma.match.count(),
        prisma.report.count({ where: { status: 'RECOVERED' } }),
        prisma.report.findMany({
          orderBy: { createdAt: 'desc' },
          take: 4,
          include: { images: true, user: { select: { name: true } } },
        }),
      ]);
  } catch (err) {
    console.error('[HomePage] Failed to query database:', err);
    dbUnavailable = true;
  }

  const integrations = getIntegrationStatus();

  return (
    <div className="space-y-16 pb-12">
      {dbUnavailable && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
          <div className="rounded-xl border border-amber-400/40 bg-amber-950/50 px-4 py-3 text-sm text-amber-100">
            <strong>Database setup required:</strong> Could not connect to PostgreSQL.
            Configure <code className="text-amber-300">DATABASE_URL</code> in your{' '}
            <code>.env</code> or Vercel Environment Variables and run{' '}
            <code className="text-amber-300">npx prisma db push</code>.
          </div>
        </div>
      )}
      {/* Hero Section */}
      <section className="border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2">
              <AnalysisModeBadge mode={integrations.aiEngine.mode} />
              <span className="text-xs font-medium text-slate-300">
                Human-verified ownership · Privacy-first recovery
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
              Reunite lost items with{' '}
              <span className="text-cyan-400">transparent detective matching</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Report a lost or found item in under two minutes. Our agentic workflow
              ranks opposite-type matches with clear factor breakdowns, protects private
              verification clues, and coordinates safe public handovers after human review.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/report/new"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white font-semibold text-sm hover:bg-blue-500 shadow-sm transition-colors"
              >
                <PlusCircle className="w-4 h-4" aria-hidden={true} />
                Report Lost or Found Item
              </Link>
              <Link
                href="/browse"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 text-white border border-white/20 font-semibold text-sm hover:bg-white/20 transition-colors"
              >
                <Search className="w-4 h-4" aria-hidden={true} />
                Browse Community Items
              </Link>
            </div>

            {/* Live Stats */}
            <dl className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 max-w-md">
              <div>
                <dt className="text-xs font-medium text-slate-400">Active Reports</dt>
                <dd className="text-2xl font-bold text-white">{totalReports}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Matches Ranked</dt>
                <dd className="text-2xl font-bold text-cyan-400">{totalMatches}</dd>
              </div>
              <div>
                <dt className="text-xs font-medium text-slate-400">Recovered</dt>
                <dd className="text-2xl font-bold text-emerald-400">{recoveredCount}</dd>
              </div>
            </dl>
          </div>

          <div className="lg:col-span-6 flex justify-center">
            <HeroDetectiveIllustration className="w-full max-w-lg drop-shadow-sm" />
          </div>
        </div>
      </section>

      {/* How the Agentic Workflow Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-slate-900">
            How the Agentic Detective Workflow Protects Owners
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Every step is logged, retryable without duplicates, and designed so AI assists
            discovery while humans confirm ownership.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            {
              step: '01',
              title: 'Report with Private Clues',
              desc: 'Share public item details and photos while keeping secret verification clues hidden from listings.',
              Icon: PlusCircle,
            },
            {
              step: '02',
              title: 'Autonomous Match Ranking',
              desc: 'Scores opposite-type items on attributes, timing, location, and optional Gemini vision—without penalizing missing fields.',
              Icon: Sparkles,
            },
            {
              step: '03',
              title: 'Private Q&A + Human Review',
              desc: 'Claimants answer non-leaking verification questions; authorized reviewers inspect and approve—never auto-approved.',
              Icon: ShieldCheck,
            },
            {
              step: '04',
              title: 'Alerts & Safe Handover',
              desc: 'Deduplicated in-app notifications guide participants to public safe-exchange spots and recovery confirmation.',
              Icon: Bell,
            },
          ].map(({ step, title, desc, Icon }) => (
            <div
              key={step}
              className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-blue-50 text-blue-800">
                  <Icon className="w-5 h-5" aria-hidden={true} />
                </span>
                <span className="text-xs font-bold text-slate-400">STEP {step}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recent Community Reports */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Recent Community Reports
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Publicly safe details only—private verification clues are always protected.
            </p>
          </div>
          <Link
            href="/browse"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900"
          >
            View all listings
            <ArrowRight className="w-4 h-4" aria-hidden={true} />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {recentReports.map((item) => (
            <Link
              key={item.id}
              href={`/items/${item.id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3 hover:border-blue-300 hover:shadow-md transition-all"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <ReportTypeBadge type={item.type} />
                  <ReportStatusBadge status={item.status} />
                  {item.isDemo && <DemoDataBadge />}
                </div>
                <h3 className="font-bold text-slate-900 group-hover:text-blue-800 line-clamp-2">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-2">
                  {item.description}
                </p>
              </div>
              <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                <p className="flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-slate-400" aria-hidden={true} />
                  {item.locationText}
                </p>
                <p className="flex items-center justify-between">
                  <span>{item.category}</span>
                  <span>{new Date(item.eventDate).toLocaleDateString()}</span>
                </p>
              </div>
            </Link>
          ))}
        </div>

        {/* Reviewer / Demo Quick Banner */}
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden={true} />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Try the complete end-to-end recovery flow locally
              </h3>
              <p className="text-xs text-slate-700 mt-0.5">
                Sign in with a seeded demo account (Alice, Bob, or Reviewer) to test reporting,
                match breakdowns, private verification Q&amp;A, reviewer approval, and notifications.
              </p>
            </div>
          </div>
          <Link
            href="/auth/signin"
            className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 shrink-0"
          >
            Sign In / Demo Accounts
          </Link>
        </div>
      </section>
    </div>
  );
}
