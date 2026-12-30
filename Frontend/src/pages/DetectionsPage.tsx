import { useEffect, useMemo, useState } from 'react';
import { FilterX, Info, Search } from 'lucide-react';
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

export function DetectionsPage({
  detections,
  workspaceName,
  initialCategory,
  onClearInitialCategory,
  onSelectIdChange,
}: {
  detections: DetectionRecord[];
  workspaceName: string;
  initialCategory?: DetectionCategory | 'all';
  onClearInitialCategory: () => void;
  onSelectIdChange: (id: string | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'all' | DetectionCategory>(initialCategory ?? 'all');
  const [severity, setSeverity] = useState<'all' | SeverityLevel>('all');
  const [status, setStatus] = useState<'all' | DetectionStatus>('all');

  useEffect(() => {
    if (initialCategory && initialCategory !== 'all') {
      setCategory(initialCategory);
      onClearInitialCategory();
    }
  }, [initialCategory, onClearInitialCategory]);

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

  function resetFilters() {
    setQuery('');
    setCategory('all');
    setSeverity('all');
    setStatus('all');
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
                    onClick={() => onSelectIdChange(row.id)}
                  >
                    <td data-label="ID & Waktu" style={{ whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectIdChange(row.id);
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
    </>
  );
}
