import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  ShieldAlert,
  Clock,
  MinusCircle,
} from 'lucide-react';
import type { DataSourceProvenance, FindingStatus, TriageCategory } from '../types/clinical';

export function TriageStatusLabel({
  category,
  large = false,
}: {
  category: TriageCategory;
  large?: boolean;
}) {
  const map: Record<
    TriageCategory,
    {
      label: string;
      bg: string;
      border: string;
      fg: string;
      Icon: typeof AlertOctagon;
    }
  > = {
    EMERGENCY: {
      label: 'EMERGENCY',
      bg: 'var(--triage-emergency-bg)',
      border: 'var(--triage-emergency-border)',
      fg: 'var(--triage-emergency-fg)',
      Icon: AlertOctagon,
    },
    URGENT: {
      label: 'URGENT',
      bg: 'var(--triage-urgent-bg)',
      border: 'var(--triage-urgent-border)',
      fg: 'var(--triage-urgent-fg)',
      Icon: AlertTriangle,
    },
    ROUTINE: {
      label: 'ROUTINE',
      bg: 'var(--triage-routine-bg)',
      border: 'var(--triage-routine-border)',
      fg: 'var(--triage-routine-fg)',
      Icon: CheckCircle2,
    },
    INSUFFICIENT_INFORMATION: {
      label: 'INSUFFICIENT INFO',
      bg: 'var(--triage-insufficient-bg)',
      border: 'var(--triage-insufficient-border)',
      fg: 'var(--triage-insufficient-fg)',
      Icon: HelpCircle,
    },
  };

  const cfg = map[category];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap shrink-0 rounded-md border ${
        large ? 'px-3 py-1.5 text-sm' : 'px-2 py-0.5 text-xs'
      }`}
      style={{
        backgroundColor: cfg.bg,
        borderColor: cfg.border,
        color: cfg.fg,
      }}
    >
      <Icon className={large ? 'w-4 h-4 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
      {cfg.label}
    </span>
  );
}

export function FindingStatusLabel({ status }: { status: FindingStatus }) {
  const map: Record<
    FindingStatus,
    { label: string; color: string; Icon: typeof CheckCircle2 }
  > = {
    verified: {
      label: 'Verified',
      color: 'var(--status-verified-fg)',
      Icon: CheckCircle2,
    },
    requires_human_review: {
      label: 'Requires human review',
      color: 'var(--status-review-fg)',
      Icon: ShieldAlert,
    },
    unverified: {
      label: 'Unverified',
      color: 'var(--status-review-fg)',
      Icon: Clock,
    },
    negative_finding: {
      label: 'Negative finding',
      color: 'var(--text-secondary)',
      Icon: MinusCircle,
    },
    not_reported: {
      label: 'Not reported',
      color: 'var(--text-muted)',
      Icon: HelpCircle,
    },
  };
  const cfg = map[status];
  const Icon = cfg.Icon;
  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"
      style={{ color: cfg.color }}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {cfg.label}
    </span>
  );
}

export function ProvenanceText({ source }: { source: DataSourceProvenance | 'not_available' }) {
  const labels: Record<DataSourceProvenance | 'not_available', string> = {
    voice_recording: 'Voice recording',
    anc_card: 'ANC card',
    manual_entry: 'Manually entered',
    ai_inferred_uncertain: 'AI-inferred / uncertain',
    not_available: 'Not available',
  };
  return (
    <span
      className="text-xs font-medium"
      style={{
        color:
          source === 'ai_inferred_uncertain'
            ? 'var(--status-review-fg)'
            : source === 'manual_entry'
              ? 'var(--status-verified-fg)'
              : 'var(--text-muted)',
      }}
    >
      {labels[source]}
    </span>
  );
}
