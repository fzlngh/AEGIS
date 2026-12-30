import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FilterX, Info, Search, ShieldCheck, X } from 'lucide-react';
import type {
  DetectionCategory,
  DetectionRecord,
  DetectionStatus,
  SeverityLevel,
} from '../types';
import {
  ALL_CATEGORIES,
  SEVERITY_META,
  STATUS_META,
  formatNumber,
  formatShortTimestamp,
} from '../data/demoData';
import { CATEGORY_META } from '../utils/scanner';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { StatusLegend } from '../components/StatusLegend';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function DetectionsPage({
  detections,
  workspaceName,
  initialCategory,
  initialSelectedId,
  onClearInitialCategory,
  onSelectIdChange,
}: {
  detections: DetectionRecord[];
  workspaceName: string;
  initialCategory?: DetectionCategory | 'all';
  initialSelectedId?: string | null;
  onClearInitialCategory: () => void;
  onSelectIdChange: (id: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | DetectionCategory>(initialCategory ?? 'all');
  const [severity, setSeverity] = useState<'all' | SeverityLevel>('all');
  const [status, setStatus] = useState<'all' | DetectionStatus>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (initialCategory && initialCategory !== 'all') {
      setCategory(initialCategory);
      onClearInitialCategory();
    }
  }, [initialCategory, onClearInitialCategory]);

  const selected = useMemo(
    () => detections.find((d) => d.id === initialSelectedId) ?? null,
    [detections, initialSelectedId],
  );

  // Full focus management: save trigger, focus close button, trap Tab/Shift+Tab, close on Escape, restore focus.
  useEffect(() => {
    if (selected) {
      if (!wasOpenRef.current) {
        if (!triggerRef.current && document.activeElement instanceof HTMLElement) {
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
          onSelectIdChange(null);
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
  }, [selected, onSelectIdChange]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return detections.filter((d) => {
      if (category !== 'all' && d.category !== category) return false;
      if (severity !== 'all' && d.severity !== severity) return false;
      if (status !== 'all') {
        if (status === 'confirmed_leak') return false;
        if (d.status !== status) return false;
      }
      if (!q) return true;
      const hay = [
        d.id,
        CATEGORY_META[d.category].label,
        d.maskedSnippet,
        d.destination,
        d.sourceApp,
        d.actor,
        d.ruleName,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [detections, query, category, severity, status]);

  function openDetail(id: string, triggerEl?: HTMLElement | null) {
    if (triggerEl) {
      triggerRef.current = triggerEl;
    } else if (document.activeElement instanceof HTMLElement) {
      triggerRef.current = document.activeElement;
    }
    onSelectIdChange(id);
  }

  function resetFilters() {
    setQuery('');
    setCategory('all');
    setSeverity('all');
    setStatus('all');
  }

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

  const hasFilters = query !== '' || category !== 'all' || severity !== 'all' || status !== 'all';

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Detections</h1>
          <p className="page-subtitle">
            Riwayat temuan sintetis untuk workspace <strong>{workspaceName}</strong> yang konsisten
            dengan Dashboard dan Activity. Semua cuplikan secret disamarkan secara default.
          </p>
        </div>
        <span className="badge badge-neutral tabular">
          {formatNumber(filtered.length)} dari {formatNumber(detections.length)} temuan
        </span>
      </div>

      <div className="notice">
        <Info size={17} aria-hidden="true" />
        <div className="notice-body">
          <strong>Masking aktif secara default.</strong>
          <span className="notice-muted">
            Nilai rahasia lengkap tidak pernah ditampilkan di tabel maupun panel detail pada MVP demo.
          </span>
        </div>
      </div>

      <section className="card card-flush" aria-label="Daftar temuan">
        <div style={{ padding: '18px 22px', borderBottom: '1px solid var(--border)' }}>
          <div className="filter-bar">
            <div className="input-icon-wrap filter-search">
              <Search size={15} className="input-leading" aria-hidden="true" />
              <label htmlFor="det-search" className="sr-only">
                Cari temuan
              </label>
              <input
                id="det-search"
                name="search"
                type="search"
                autoComplete="off"
                spellCheck={false}
                className="input"
                placeholder="Cari ID, kategori, rule, atau tujuan…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <label htmlFor="det-cat" className="sr-only">
              Filter kategori
            </label>
            <select
              id="det-cat"
              name="category"
              className="select filter-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as 'all' | DetectionCategory)}
            >
              <option value="all">Semua kategori</option>
              {ALL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>

            <label htmlFor="det-sev" className="sr-only">
              Filter severity
            </label>
            <select
              id="det-sev"
              name="severity"
              className="select filter-select"
              value={severity}
              onChange={(e) => setSeverity(e.target.value as 'all' | SeverityLevel)}
            >
              <option value="all">Semua severity</option>
              {(Object.keys(SEVERITY_META) as SeverityLevel[]).map((sev) => (
                <option key={sev} value={sev}>
                  {SEVERITY_META[sev].label}
                </option>
              ))}
            </select>

            <label htmlFor="det-status" className="sr-only">
              Filter status
            </label>
            <select
              id="det-status"
              name="status"
              className="select filter-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'all' | DetectionStatus)}
            >
              <option value="all">Semua status</option>
              {(Object.keys(STATUS_META) as DetectionStatus[]).map((st) => (
                <option key={st} value={st}>
                  {STATUS_META[st].label}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button type="button" className="btn btn-sm btn-ghost" onClick={resetFilters}>
                Reset
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="state-box">
            <div className="state-icon">
              <FilterX size={20} aria-hidden="true" />
            </div>
            <h3>
              {status === 'confirmed_leak'
                ? 'Tidak ada Confirmed leak di data demo'
                : 'Tidak ada temuan yang cocok'}
            </h3>
            <p>
              {status === 'confirmed_leak'
                ? 'Confirmed leak hanya dapat ditetapkan dari bukti insiden nyata, bukan hasil scan lokal atau simulasi frontend.'
                : 'Coba longgarkan kata kunci pencarian atau reset filter untuk melihat seluruh temuan sintetis.'}
            </p>
            <button type="button" className="btn btn-sm" onClick={resetFilters}>
              Reset semua filter
            </button>
          </div>
        ) : (
          <div className="table-wrap table-mobile-cards">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">ID &amp; Waktu</th>
                  <th scope="col">Kategori</th>
                  <th scope="col">Severity</th>
                  <th scope="col">Cuplikan tersamarkan</th>
                  <th scope="col">Tujuan</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    className="clickable"
                    onClick={(e) => openDetail(row.id, e.currentTarget.querySelector('button'))}
                  >
                    <td data-label="ID & Waktu" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(row.id, e.currentTarget);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 2,
                          color: 'inherit',
                        }}
                        aria-label={`Buka detail temuan ${row.id}`}
                      >
                        <span
                          className="mono"
                          translate="no"
                          style={{ fontWeight: 600, color: 'var(--accent-fg)' }}
                        >
                          {row.id}
                        </span>
                        <span style={{ fontSize: 11.5, color: 'var(--text-subtle)' }}>
                          {formatShortTimestamp(row.timestamp)}
                        </span>
                      </button>
                    </td>
                    <td data-label="Kategori" style={{ fontWeight: 600 }}>
                      {CATEGORY_META[row.category].label}
                    </td>
                    <td data-label="Severity">
                      <SeverityBadge severity={row.severity} />
                    </td>
                    <td data-label="Cuplikan">
                      <span className="snippet-chip" translate="no">
                        {row.maskedSnippet}
                      </span>
                    </td>
                    <td data-label="Tujuan" style={{ color: 'var(--text-muted)' }}>
                      {row.destination}
                    </td>
                    <td data-label="Status">
                      <StatusBadge status={row.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-label="Legenda status">
        <div className="card-head">
          <div>
            <h2 className="card-title">Keterangan status</h2>
            <p className="card-desc">Gunakan status secara akurat saat meninjau hasil pemindaian.</p>
          </div>
        </div>
        <StatusLegend />
      </section>

      {selected && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onSelectIdChange(null);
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
                    {selected.id}
                  </h2>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => void handleCopyId(selected.id)}
                    aria-label={`Salin ID temuan ${selected.id}`}
                    style={{ height: 28, padding: '0 8px' }}
                  >
                    {copiedId === selected.id ? (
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
                  {copiedId === selected.id ? `ID ${selected.id} disalin ke clipboard.` : ''}
                </span>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="btn-icon"
                onClick={() => onSelectIdChange(null)}
                aria-label="Tutup detail temuan"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>

            <div className="drawer-body" style={{ overscrollBehavior: 'contain' }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <SeverityBadge severity={selected.severity} />
                <StatusBadge status={selected.status} />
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
                  {selected.maskedSnippet}
                </pre>
              </div>

              <dl className="meta-kv">
                <dt>Kategori</dt>
                <dd style={{ fontWeight: 600 }}>{CATEGORY_META[selected.category].label}</dd>

                <dt>Rule terpicu</dt>
                <dd className="mono" translate="no">
                  {selected.ruleName}
                </dd>

                <dt>Lokasi</dt>
                <dd>{selected.lineRef}</dd>

                <dt>Sumber</dt>
                <dd>{selected.sourceApp}</dd>

                <dt>Tujuan (draft)</dt>
                <dd>{selected.destination}</dd>

                <dt>Aktor sintetis</dt>
                <dd className="mono" translate="no" style={{ fontSize: 12.5 }}>
                  {selected.actor}
                </dd>

                <dt>Waktu</dt>
                <dd className="tabular">{formatShortTimestamp(selected.timestamp)}</dd>

                <dt>Arti status</dt>
                <dd style={{ color: 'var(--text-muted)' }}>
                  {STATUS_META[selected.status].description}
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
                <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{selected.recommendation}</p>
              </div>
            </div>

            <div className="drawer-footer">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onSelectIdChange(null)}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
