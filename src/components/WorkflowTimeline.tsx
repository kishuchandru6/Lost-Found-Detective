'use client';

import React, { useState } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  FileSearch,
  Handshake,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { WORKFLOW_STEPS, WORKFLOW_STEP_META, type WorkflowStep } from '@/lib/constants';
import { AnalysisModeBadge } from './StatusBadge';

export interface WorkflowEventItem {
  id: string;
  step: string;
  status: string;
  mode: string;
  details: string | null;
  createdAt: string;
}

const STEP_ICONS: Record<
  WorkflowStep,
  React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
> = {
  REPORT_DETECTED: FileSearch,
  CONTENT_ANALYZED: Sparkles,
  MATCHES_RANKED: ShieldCheck,
  NOTIFICATIONS_DISPATCHED: Bell,
  VERIFICATION_PREPARED: ShieldCheck,
  AWAITING_HUMAN_REVIEW: UserCheck,
  RECOVERY_COMPLETED: Handshake,
};

export function WorkflowTimeline({
  reportId,
  events,
  canRetry = false,
  onRetried,
}: {
  reportId: string;
  events: WorkflowEventItem[];
  canRetry?: boolean;
  onRetried?: () => void;
}) {
  const [retrying, setRetrying] = useState(false);
  const [retryMsg, setRetryMsg] = useState<string | null>(null);

  // Pick latest event per step
  const latestByStep = new Map<string, WorkflowEventItem>();
  for (const ev of events) {
    latestByStep.set(ev.step, ev);
  }

  async function handleRetry() {
    setRetrying(true);
    setRetryMsg(null);
    try {
      const res = await fetch(`/api/reports/${reportId}/retry`, {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setRetryMsg(data.error || 'Retry failed.');
      } else {
        setRetryMsg(
          `Workflow re-processed safely (${data.workflow?.matchesFound ?? 0} match(es) checked, no duplicate alerts).`
        );
        onRetried?.();
      }
    } catch {
      setRetryMsg('Network error while retrying workflow.');
    } finally {
      setRetrying(false);
    }
  }

  return (
    <section
      aria-label="Agentic Detective Workflow Timeline"
      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Agentic Activity Timeline
          </h2>
          <p className="text-xs text-slate-600">
            Observable, idempotent steps from report intake to human-verified recovery.
          </p>
        </div>
        {canRetry && (
          <button
            type="button"
            onClick={handleRetry}
            disabled={retrying}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-blue-200 bg-blue-50 text-blue-900 hover:bg-blue-100 disabled:opacity-50 transition-colors"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${retrying ? 'animate-spin' : ''}`}
              aria-hidden={true}
            />
            {retrying ? 'Re-processing...' : 'Retry Processing'}
          </button>
        )}
      </div>

      {retryMsg && (
        <div
          role="status"
          className="rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900"
        >
          {retryMsg}
        </div>
      )}

      <ol className="relative border-l-2 border-slate-200 ml-3 space-y-4">
        {WORKFLOW_STEPS.map((stepKey) => {
          const ev = latestByStep.get(stepKey);
          const meta = WORKFLOW_STEP_META[stepKey];
          const Icon = STEP_ICONS[stepKey];
          const status = ev?.status ?? 'UPCOMING';

          const dotClass =
            status === 'COMPLETED'
              ? 'bg-emerald-600 text-white border-emerald-200'
              : status === 'FAILED'
                ? 'bg-rose-600 text-white border-rose-200'
                : status === 'PENDING'
                  ? 'bg-amber-500 text-white border-amber-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200';

          return (
            <li key={stepKey} className="ml-6">
              <span
                className={`absolute -left-[13px] flex items-center justify-center w-6 h-6 rounded-full border-2 ${dotClass}`}
                aria-hidden="true"
              >
                {status === 'COMPLETED' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : status === 'FAILED' ? (
                  <AlertCircle className="w-3.5 h-3.5" />
                ) : status === 'PENDING' ? (
                  <Clock className="w-3.5 h-3.5" />
                ) : (
                  <Icon className="w-3 h-3" />
                )}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {meta.label}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  ({status === 'UPCOMING' ? 'Not started' : status})
                </span>
                {ev && <AnalysisModeBadge mode={ev.mode} />}
                {ev && (
                  <time
                    dateTime={ev.createdAt}
                    className="text-xs text-slate-500 ml-auto"
                  >
                    {new Date(ev.createdAt).toLocaleString()}
                  </time>
                )}
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                {ev?.details || meta.description}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
