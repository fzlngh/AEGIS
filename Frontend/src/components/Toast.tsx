import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ToastMessage } from '../types';

const VARIANT_META: Record<
  ToastMessage['variant'],
  { Icon: LucideIcon; color: string; bg: string; border: string }
> = {
  success: {
    Icon: CheckCircle2,
    color: 'var(--success-fg)',
    bg: 'var(--success-soft)',
    border: 'var(--success-border)',
  },
  warning: {
    Icon: AlertTriangle,
    color: 'var(--warning-fg)',
    bg: 'var(--warning-soft)',
    border: 'var(--warning-border)',
  },
  error: {
    Icon: AlertCircle,
    color: 'var(--danger-fg)',
    bg: 'var(--danger-soft)',
    border: 'var(--danger-border)',
  },
  info: {
    Icon: Info,
    color: 'var(--accent-fg)',
    bg: 'var(--accent-soft)',
    border: 'var(--accent-border)',
  },
};

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => {
        const { Icon, color, bg, border } = VARIANT_META[toast.variant];

        return (
          <div
            key={toast.id}
            className={`toast toast-${toast.variant}`}
            style={{
              background: 'var(--glass-bg-strong)',
              backdropFilter: 'var(--glass-blur)',
              WebkitBackdropFilter: 'var(--glass-blur)',
              borderColor: border,
              borderRadius: '14px',
              boxShadow: 'var(--shadow-lg)',
              alignItems: 'center',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 28,
                height: 28,
                borderRadius: 9,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: bg,
                border: `1px solid ${border}`,
                color,
                flexShrink: 0,
              }}
            >
              <Icon size={15} aria-hidden="true" />
            </span>
            <div className="toast-body">
              <div className="toast-title">{toast.title}</div>
              {toast.description && <div className="toast-desc">{toast.description}</div>}
            </div>
            <button
              type="button"
              className="btn-icon toast-close"
              style={{ flexShrink: 0 }}
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
