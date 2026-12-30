import { useEffect, useRef, useState } from 'react';
import { Eye, Info, Plug, ShieldOff, X } from 'lucide-react';
import type { IntegrationItem, ToastMessage } from '../types';
import { DEMO_INTEGRATIONS } from '../data/demoData';

function getFocusable(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

export function IntegrationsPage({
  onNotify,
}: {
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}) {
  const [selected, setSelected] = useState<IntegrationItem | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!selected) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const raf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSelected(null);
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable(dialogRef.current);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      triggerRef.current?.focus();
    };
  }, [selected]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title" translate="no">
            Integrations
          </h1>
          <p className="page-subtitle">
            Daftar rencana kanal intersepsi dan alert. Prototype ini tidak mengaktifkan koneksi
            eksternal atau meminta izin akses apa pun.
          </p>
        </div>
      </div>

      <div className="notice">
        <Info size={17} aria-hidden="true" />
        <div className="notice-body">
          <strong>Tidak ada integrasi produksi yang terhubung.</strong>
          <span className="notice-muted">
            Semua kartu berstatus{' '}
            <span className="mono" translate="no">
              Not connected
            </span>{' '}
            atau{' '}
            <span className="mono" translate="no">
              Demo only
            </span>
            .
          </span>
        </div>
      </div>

      <section className="cards-grid-3" aria-label="Kartu integrasi demo">
        {DEMO_INTEGRATIONS.map((item) => {
          const isDemo = item.status === 'demo_only';
          return (
            <article key={item.id} className="card integration-card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <span
                  className={`kpi-icon-tile ${isDemo ? '' : 'neutral'}`}
                  aria-hidden="true"
                >
                  {isDemo ? <Plug size={20} /> : <ShieldOff size={20} />}
                </span>
                <span
                  className={`badge ${isDemo ? 'badge-accent' : 'badge-neutral'}`}
                  translate="no"
                >
                  {isDemo ? 'Demo only' : 'Not connected'}
                </span>
              </div>

              <div>
                <h2 className="card-title">{item.name}</h2>
                <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginTop: 2 }}>
                  {item.type}
                </div>
              </div>

              <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                {item.description}
              </p>

              <div className="integration-card-foot">
                <span style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                  {item.plannedScope}
                </span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={(e) => {
                    triggerRef.current = e.currentTarget;
                    setSelected(item);
                    onNotify({
                      variant: 'info',
                      title: `${item.name} — ${isDemo ? 'Demo only' : 'Not connected'}`,
                      description: 'Pratinjau konsep saja; tidak ada koneksi nyata dibuat.',
                    });
                  }}
                >
                  <Eye size={13} aria-hidden="true" />
                  Detail
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {selected && (
        <div
          className="modal-backdrop center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="int-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          <div className="modal-dialog" ref={dialogRef}>
            <div className="drawer-header">
              <div>
                <span
                  className={`badge ${selected.status === 'demo_only' ? 'badge-accent' : 'badge-neutral'}`}
                  translate="no"
                >
                  {selected.status === 'demo_only' ? 'Demo only' : 'Not connected'}
                </span>
                <h2 id="int-modal-title" style={{ fontSize: 18, marginTop: 8 }}>
                  {selected.name}
                </h2>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="btn-icon"
                onClick={() => setSelected(null)}
                aria-label="Tutup detail integrasi"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="drawer-body">
              <p style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                {selected.description}
              </p>
              <dl className="meta-kv">
                <dt>Kategori</dt>
                <dd>{selected.type}</dd>
                <dt>Cakupan rencana</dt>
                <dd>{selected.plannedScope}</dd>
                <dt>Izin diminta</dt>
                <dd>Tidak ada (prototype frontend)</dd>
              </dl>
              <div className="notice">
                <Info size={16} aria-hidden="true" />
                <div className="notice-body">
                  Koneksi produksi, autentikasi OAuth, dan pemrosesan data harus dirancang setelah
                  model ancaman serta arsitektur backend disepakati.
                </div>
              </div>
            </div>
            <div className="drawer-footer">
              <button type="button" className="btn btn-primary" onClick={() => setSelected(null)}>
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
