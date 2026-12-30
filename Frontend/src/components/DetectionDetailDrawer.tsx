import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ShieldCheck, X } from 'lucide-react';
import type { DetectionRecord } from '../types';
import { STATUS_META, formatShortTimestamp } from '../data/demoData';
import { CATEGORY_META } from '../utils/scanner';
import { SeverityBadge, StatusBadge } from './Badges';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function DetectionDetailDrawer({
  detection,
  onClose,
}: {
  detection: DetectionRecord | null;
  onClose: () => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Full focus management: save trigger, focus close button, trap Tab/Shift+Tab, close on Escape, restore focus.
  useEffect(() => {
    if (detection) {
      if (!wasOpenRef.current) {
        if (document.activeElement instanceof HTMLElement) {
          triggerRef.current = document.activeElement;
        }
        wasOpenRef.current = true;
      }

      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const focusTimer = window.setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 0);

      function onKeyDown(e: KeyboardEvent) {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
          return;
        }
        if (e.key === 'Tab' && drawerRef.current) {
          const focusables = Array.from(
            drawerRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
          ).filter((el) => el.offsetParent !== null);
          if (focusables.length === 0) return;

          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          const active = document.activeElement as HTMLElement | null;

          if (e.shiftKey) {
            if (!active || active === first || !drawerRef.current.contains(active)) {
              e.preventDefault();
              last.focus();
            }
          } else if (!active || active === last || !drawerRef.current.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }

      document.addEventListener('keydown', onKeyDown);
      return () => {
        window.clearTimeout(focusTimer);
        document.body.style.overflow = prevOverflow;
        document.removeEventListener('keydown', onKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      setCopiedId(null);
      const target = triggerRef.current;
      triggerRef.current = null;
      if (target && target.isConnected) {
        target.focus();
      }
    }
  }, [detection, onClose]);

  async function handleCopyId(id: string) {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(id);
      } else {
        const helper = document.createElement('textarea');
        helper.value = id;
        helper.setAttribute('readonly', '');
        helper.setAttribute('aria-hidden', 'true');
        helper.tabIndex = -1;
        helper.style.position = 'fixed';
        helper.style.opacity = '0';
        document.body.appendChild(helper);
        try {
          helper.select();
          document.execCommand('copy');
        } finally {
          helper.remove();
        }
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === id ? null : curr));
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  }

  if (!detection) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="detail-drawer" ref={drawerRef}>
        <div className="drawer-header">
          <div>
            <div className="mono" style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
              Detection detail (demo)
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2 }}>
              <h2 id="detail-title" translate="no" style={{ fontSize: 20 }}>
                {detection.id}
              </h2>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => void handleCopyId(detection.id)}
                aria-label={`Salin ID temuan ${detection.id}`}
                style={{ height: 28, padding: '0 8px' }}
              >
                {copiedId === detection.id ? (
                  <>
                    <Check size={13} aria-hidden="true" />
                    Disalin
                  </>
                ) : (
                  <>
                    <Copy size={13} aria-hidden="true" />
                    Salin ID
                  </>
                )}
              </button>
            </div>
            <span className="sr-only" aria-live="polite">
              {copiedId === detection.id ? `ID ${detection.id} disalin ke clipboard.` : ''}
            </span>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Tutup detail temuan"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="drawer-body" style={{ overscrollBehavior: 'contain' }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <SeverityBadge severity={detection.severity} />
            <StatusBadge status={detection.status} />
            <span className="badge badge-neutral" translate="no">
              Masked by default
            </span>
          </div>

          <div className="notice">
            <ShieldCheck size={17} aria-hidden="true" />
            <div className="notice-body">
              <strong>Nilai rahasia penuh disembunyikan.</strong>
              <span className="notice-muted">
                Hanya metadata aman dan cuplikan tersamarkan yang ditampilkan.
              </span>
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginBottom: 6 }}>
              Cuplikan tersamarkan
            </div>
            <pre className="sanitized-pre" translate="no" style={{ padding: '12px 14px' }}>
              {detection.maskedSnippet}
            </pre>
          </div>

          <dl className="meta-kv">
            <dt>Kategori</dt>
            <dd style={{ fontWeight: 600 }}>{CATEGORY_META[detection.category].label}</dd>

            <dt>Rule terpicu</dt>
            <dd className="mono" translate="no">
              {detection.ruleName}
            </dd>

            <dt>Lokasi</dt>
            <dd>{detection.lineRef}</dd>

            <dt>Sumber</dt>
            <dd>{detection.sourceApp}</dd>

            <dt>Tujuan (draft)</dt>
            <dd>{detection.destination}</dd>

            <dt>Aktor sintetis</dt>
            <dd className="mono" translate="no" style={{ fontSize: 12.5 }}>
              {detection.actor}
            </dd>

            <dt>Waktu</dt>
            <dd className="tabular">{formatShortTimestamp(detection.timestamp)}</dd>

            <dt>Arti status</dt>
            <dd style={{ color: 'var(--text-muted)' }}>
              {STATUS_META[detection.status].description}
            </dd>
          </dl>

          <div
            style={{
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border)',
              borderRadius: 16,
              padding: 16,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 650, marginBottom: 4 }}>
              Rekomendasi tindakan
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{detection.recommendation}</p>
          </div>
        </div>

        <div className="drawer-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
