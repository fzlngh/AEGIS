import { AlertTriangle, Ban, Eye, ShieldAlert, type LucideIcon } from 'lucide-react';
import { STATUS_META } from '../data/demoData';
import type { DetectionStatus } from '../types';
import { StatusBadge } from './Badges';

const ORDER: DetectionStatus[] = ['detected', 'blocked', 'needs_review', 'confirmed_leak'];

const STATUS_ITEM_META: Record<
  DetectionStatus,
  {
    origin: string;
    Icon: LucideIcon;
    color: string;
    bg: string;
    border: string;
  }
> = {
  detected: {
    origin: 'Sumber: scan lokal',
    Icon: Eye,
    color: 'var(--info-fg)',
    bg: 'var(--info-soft)',
    border: 'var(--info-border)',
  },
  blocked: {
    origin: 'Sumber: simulasi kebijakan',
    Icon: Ban,
    color: 'var(--danger-fg)',
    bg: 'var(--danger-soft)',
    border: 'var(--danger-border)',
  },
  needs_review: {
    origin: 'Sumber: scan lokal',
    Icon: AlertTriangle,
    color: 'var(--warning-fg)',
    bg: 'var(--warning-soft)',
    border: 'var(--warning-border)',
  },
  confirmed_leak: {
    origin: 'Bukan hasil scan lokal',
    Icon: ShieldAlert,
    color: 'var(--critical-fg)',
    bg: 'var(--critical-soft)',
    border: 'var(--critical-border)',
  },
};

export function StatusLegend({ layout = 'vertical' }: { layout?: 'vertical' | 'grid' }) {
  const isGrid = layout === 'grid';

  return (
    <div
      className={isGrid ? 'status-legend-grid' : 'status-legend-list'}
      role="group"
      aria-label="Penjelasan status temuan"
      style={
        isGrid
          ? undefined
          : {
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-3)',
            }
      }
    >
      {ORDER.map((status, idx) => {
        const meta = STATUS_ITEM_META[status];
        const { Icon } = meta;
        const isConfirmed = status === 'confirmed_leak';

        return (
          <div
            key={status}
            className={isGrid ? 'legend-card' : 'legend-item'}
            style={
              isGrid
                ? isConfirmed
                  ? { borderColor: 'var(--critical-border)' }
                  : undefined
                : {
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 'var(--space-3)',
                    paddingBottom: idx < ORDER.length - 1 ? 'var(--space-3)' : 0,
                    borderBottom: idx < ORDER.length - 1 ? '1px solid var(--border)' : 'none',
                  }
            }
          >
            <div
              className="legend-node"
              aria-hidden="true"
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: meta.bg,
                border: `1px solid ${meta.border}`,
                color: meta.color,
                flexShrink: 0,
                boxShadow: `0 0 16px ${meta.bg}`,
              }}
            >
              <Icon size={15} aria-hidden="true" />
            </div>

            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--space-2)',
                  flexWrap: 'wrap',
                }}
              >
                <StatusBadge status={status} />
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: isConfirmed ? 'var(--critical-fg)' : 'var(--text-subtle)',
                  }}
                >
                  {meta.origin}
                </span>
              </div>
              <p
                style={{
                  fontSize: 12,
                  lineHeight: 1.45,
                  color: 'var(--text-muted)',
                  margin: 0,
                }}
              >
                {STATUS_META[status].description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
