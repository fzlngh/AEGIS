import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  Info,
  ShieldAlert,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import type { DetectionStatus, PolicyAction, SeverityLevel } from '../types';
import { SEVERITY_META, STATUS_META } from '../data/demoData';

const ICON_SIZE = 12;

const PILL_STYLE = { borderRadius: 'var(--radius-pill)' } as const;

const SEVERITY_BADGE_MAP: Record<
  SeverityLevel,
  { className: string; colorVar: string; Icon: LucideIcon }
> = {
  critical: { className: 'badge badge-critical', colorVar: 'var(--critical-fg)', Icon: ShieldAlert },
  high: { className: 'badge badge-danger', colorVar: 'var(--danger-fg)', Icon: AlertCircle },
  medium: { className: 'badge badge-warning', colorVar: 'var(--warning-fg)', Icon: AlertTriangle },
  low: { className: 'badge badge-neutral', colorVar: 'var(--text-muted)', Icon: Info },
};

const STATUS_BADGE_MAP: Record<
  DetectionStatus,
  { className: string; colorVar: string; Icon: LucideIcon }
> = {
  detected: { className: 'badge badge-info', colorVar: 'var(--info-fg)', Icon: Eye },
  blocked: { className: 'badge badge-danger', colorVar: 'var(--danger-fg)', Icon: Ban },
  needs_review: { className: 'badge badge-warning', colorVar: 'var(--warning-fg)', Icon: AlertTriangle },
  confirmed_leak: { className: 'badge badge-critical', colorVar: 'var(--critical-fg)', Icon: ShieldAlert },
};

const POLICY_ACTION_MAP: Record<
  PolicyAction,
  { label: string; className: string; colorVar: string; Icon: LucideIcon }
> = {
  block: { label: 'Block', className: 'badge badge-danger', colorVar: 'var(--danger-fg)', Icon: Ban },
  warn: { label: 'Warn', className: 'badge badge-warning', colorVar: 'var(--warning-fg)', Icon: AlertTriangle },
  allow: { label: 'Allow', className: 'badge badge-success', colorVar: 'var(--success-fg)', Icon: CheckCircle2 },
};

export function SeverityBadge({ severity }: { severity: SeverityLevel }) {
  const { className, colorVar, Icon } = SEVERITY_BADGE_MAP[severity];
  return (
    <span className={className} style={{ ...PILL_STYLE, color: colorVar }} translate="no">
      <Icon size={ICON_SIZE} aria-hidden="true" />
      {SEVERITY_META[severity].label}
    </span>
  );
}

export function StatusBadge({ status }: { status: DetectionStatus }) {
  const { className, colorVar, Icon } = STATUS_BADGE_MAP[status];
  const meta = STATUS_META[status];
  return (
    <span
      className={className}
      style={{ ...PILL_STYLE, color: colorVar }}
      title={meta.description}
      translate="no"
    >
      <Icon size={ICON_SIZE} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function PolicyActionBadge({ action }: { action: PolicyAction }) {
  const { label, className, colorVar, Icon } = POLICY_ACTION_MAP[action];
  return (
    <span className={className} style={{ ...PILL_STYLE, color: colorVar }} translate="no">
      <Icon size={ICON_SIZE} aria-hidden="true" />
      {label}
    </span>
  );
}

export function DemoBadge({ label = 'Demo lokal' }: { label?: string }) {
  return (
    <span className="badge badge-accent" style={{ ...PILL_STYLE, color: 'var(--accent-fg)' }}>
      <ShieldCheck size={ICON_SIZE} aria-hidden="true" />
      {label}
    </span>
  );
}
