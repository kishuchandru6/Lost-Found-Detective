import React from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Cpu,
  HelpCircle,
  Lock,
  Search,
  Sparkles,
  Tag,
  XCircle,
} from 'lucide-react';

interface BadgeConfig {
  label: string;
  classes: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}

const REPORT_TYPE_MAP: Record<string, BadgeConfig> = {
  LOST: {
    label: 'Lost Item',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    Icon: Search,
  },
  FOUND: {
    label: 'Found Item',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    Icon: CheckCircle2,
  },
};

const REPORT_STATUS_MAP: Record<string, BadgeConfig> = {
  OPEN: {
    label: 'Open',
    classes: 'bg-slate-100 text-slate-800 border-slate-300',
    Icon: Clock,
  },
  MATCHED: {
    label: 'Potential Match',
    classes: 'bg-blue-50 text-blue-900 border-blue-300',
    Icon: Sparkles,
  },
  CLAIMED: {
    label: 'Claim Active',
    classes: 'bg-indigo-50 text-indigo-900 border-indigo-300',
    Icon: Lock,
  },
  RECOVERED: {
    label: 'Recovered',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    Icon: CheckCircle2,
  },
  CLOSED: {
    label: 'Closed',
    classes: 'bg-slate-200 text-slate-700 border-slate-400',
    Icon: XCircle,
  },
};

const CLAIM_STATUS_MAP: Record<string, BadgeConfig> = {
  PENDING: {
    label: 'Pending Review',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    Icon: Clock,
  },
  NEEDS_MORE_INFO: {
    label: 'Needs More Info',
    classes: 'bg-orange-50 text-orange-900 border-orange-300',
    Icon: HelpCircle,
  },
  APPROVED: {
    label: 'Approved',
    classes: 'bg-emerald-50 text-emerald-900 border-emerald-300',
    Icon: CheckCircle2,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-900 border-rose-300',
    Icon: XCircle,
  },
  RECOVERED: {
    label: 'Recovered',
    classes: 'bg-teal-50 text-teal-900 border-teal-300',
    Icon: CheckCircle2,
  },
};

export function ReportTypeBadge({ type }: { type: string }) {
  const cfg = REPORT_TYPE_MAP[type] ?? {
    label: type,
    classes: 'bg-slate-100 text-slate-800 border-slate-300',
    Icon: Tag,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden={true} />
      {cfg.label}
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: string }) {
  const cfg = REPORT_STATUS_MAP[status] ?? {
    label: status,
    classes: 'bg-slate-100 text-slate-800 border-slate-300',
    Icon: AlertCircle,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden={true} />
      {cfg.label}
    </span>
  );
}

export function ClaimStatusBadge({ status }: { status: string }) {
  const cfg = CLAIM_STATUS_MAP[status] ?? {
    label: status,
    classes: 'bg-slate-100 text-slate-800 border-slate-300',
    Icon: AlertCircle,
  };
  const Icon = cfg.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${cfg.classes}`}
    >
      <Icon className="w-3.5 h-3.5" aria-hidden={true} />
      {cfg.label}
    </span>
  );
}

export function AnalysisModeBadge({ mode }: { mode: string }) {
  if (mode === 'GEMINI') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-blue-50 text-blue-900 border-blue-300">
        <Sparkles className="w-3.5 h-3.5" aria-hidden={true} />
        Gemini AI
      </span>
    );
  }
  if (mode === 'FALLBACK') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-slate-100 text-slate-800 border-slate-300">
        <Cpu className="w-3.5 h-3.5" aria-hidden={true} />
        Deterministic Fallback
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border bg-slate-50 text-slate-700 border-slate-200">
      <Clock className="w-3.5 h-3.5" aria-hidden={true} />
      System
    </span>
  );
}

export function DemoDataBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium border bg-purple-50 text-purple-900 border-purple-200"
      title="Seeded sample record for local demonstration"
    >
      <Tag className="w-3 h-3" aria-hidden={true} />
      Demo Data
    </span>
  );
}
