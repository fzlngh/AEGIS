import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FilterX,
  Info,
  RotateCcw,
  ScanSearch,
  ShieldCheck,
} from 'lucide-react';
import type {
  DetectionCategory,
  DetectionRecord,
  DetectionStatus,
  TimeRange,
} from '../types';
import {
  ALL_CATEGORIES,
  TIME_RANGE_HOURS,
  TIME_RANGE_LABELS,
  formatNumber,
  formatRelativeTime,
  getTrendBucketsForWorkspace,
} from '../data/demoData';
import { CATEGORY_META } from '../utils/scanner';
import {
  CategoryBarChart,
  ScanRatioGauge,
  TrendLineChart,
} from '../components/Charts';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { StatusLegend } from '../components/StatusLegend';

const RANGES: TimeRange[] = ['24h', '7d', '30d'];
const STATUS_FILTERS: Array<{ id: 'all' | DetectionStatus; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'detected', label: 'Detected' },
  { id: 'blocked', label: 'Blocked' },
  { id: 'needs_review', label: 'Needs review' },
  { id: 'confirmed_leak', label: 'Confirmed leak' },
];

export function DashboardPage({
  detections,
  userName,
  workspaceId,
  workspaceName,
  onGoScanner,
  onOpenDetection,
  onGoDetectionsFiltered,
}: {
  detections: DetectionRecord[];
  userName: string;
  workspaceId: string;
  workspaceName: string;
  onGoScanner: () => void;
  onOpenDetection: (id: string) => void;
  onGoDetectionsFiltered: (category?: DetectionCategory) => void;
}) {
  const [range, setRange] = useState<TimeRange>('7d');
  const [statusFilter, setStatusFilter] = useState<'all' | DetectionStatus>('all');
  const [loading, setLoading] = useState(false);
  const [simulatedError, setSimulatedError] = useState(false);
  const hasMountedRef = useRef(false);
  const heroGlowId = useId();

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    setLoading(true);
    const timer = window.setTimeout(() => setLoading(false), 160);
    return () => window.clearTimeout(timer);
  }, [range, workspaceId]);

  const rangedDetections = useMemo(() => {
    const limit = TIME_RANGE_HOURS[range];
    return detections.filter((d) => d.hoursAgo <= limit);
  }, [detections, range]);

  const trendBuckets = useMemo(
    () => getTrendBucketsForWorkspace(workspaceId, range, rangedDetections),
    [workspaceId, range, rangedDetections],
  );

  const kpis = useMemo(() => {
    const scanned = trendBuckets.reduce((sum, b) => sum + b.scans, 0);
    const needsReview = rangedDetections.filter((d) => d.status === 'needs_review').length;
    return {
      scanned,
      detected: rangedDetections.length,
      needsReview,
    };
  }, [rangedDetections, trendBuckets]);

  const categoryData = useMemo(() => {
    const counts = new Map<DetectionCategory, number>();
    for (const cat of ALL_CATEGORIES) counts.set(cat, 0);
    for (const d of rangedDetections) {
      counts.set(d.category, (counts.get(d.category) ?? 0) + 1);
    }
    return ALL_CATEGORIES.map((category) => ({
      category,
      count: counts.get(category) ?? 0,
    })).sort((a, b) => b.count - a.count);
  }, [rangedDetections]);

  const tableRows = useMemo(() => {
    if (statusFilter === 'all') return rangedDetections.slice(0, 8);
    if (statusFilter === 'confirmed_leak') return [];
    return rangedDetections.filter((d) => d.status === statusFilter).slice(0, 8);
  }, [rangedDetections, statusFilter]);

  function handleRetry() {
    setSimulatedError(false);
    setLoading(true);
    window.setTimeout(() => setLoading(false), 160);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Ringkasan temuan data sensitif sintetis untuk{' '}
            {workspaceId === 'ws-all' ? (
              <strong>seluruh workspace</strong>
            ) : (
              <>
                workspace <strong>{workspaceName}</strong>
              </>
            )}
            . Temuan scanner bukan insiden kebocoran terkonfirmasi.
          </p>
        </div>

        <div className="page-actions">
          <div className="segmented" role="group" aria-label="Rentang waktu dashboard">
            {RANGES.map((r) => (
              <button
                key={r}
                type="button"
                className={`seg-btn${range === r ? ' active' : ''}`}
                aria-pressed={range === r}
                onClick={() => setRange(r)}
              >
                {TIME_RANGE_LABELS[r]}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-primary" onClick={onGoScanner}>
            <ScanSearch size={16} aria-hidden="true" />
            Pindai prompt
          </button>
        </div>
      </div>

      <div className="notice">
        <Info size={17} aria-hidden="true" />
        <div className="notice-body">
          <strong>Demo lokal — data sintetis.</strong>
          <span className="notice-muted">
            Metrik dan grafik dihitung lokal dari data contoh{' '}
            {workspaceId === 'ws-all' ? 'seluruh workspace' : `workspace ${workspaceName}`}. Tidak
            terhubung ke provider AI atau backend produksi.
          </span>
        </div>
      </div>

      {/* Row 1: Full-width Welcome Hero Card */}
      <section aria-label="Ringkasan sesi">
        <div
          className="card hero-welcome-card"
          style={{ position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 176 }}
        >
          {/* Pure-SVG concentric shield motif — zero external images or stock art */}
          <svg
            aria-hidden="true"
            viewBox="0 0 260 220"
            style={{
              position: 'absolute',
              right: -18,
              bottom: -26,
              width: 248,
              height: 210,
              pointerEvents: 'none',
              opacity: 0.72,
            }}
          >
            <defs>
              <radialGradient id={heroGlowId} cx="58%" cy="55%" r="52%">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.48" />
                <stop offset="55%" stopColor="var(--cyan)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="152" cy="116" r="106" fill={`url(#${heroGlowId})`} />
            <circle cx="152" cy="116" r="82" fill="none" stroke="var(--accent)" strokeOpacity="0.28" strokeWidth="1.2" />
            <circle cx="152" cy="116" r="58" fill="none" stroke="var(--cyan)" strokeOpacity="0.34" strokeWidth="1.2" strokeDasharray="4 5" />
            <circle cx="152" cy="116" r="36" fill="var(--accent-soft)" stroke="var(--cyan)" strokeOpacity="0.55" strokeWidth="1.4" />
            <path
              d="M152 94 L170 101 V116 C170 128 162.5 137 152 141 C141.5 137 134 128 134 116 V101 Z"
              fill="var(--surface)"
              fillOpacity="0.7"
              stroke="var(--cyan)"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M145 117 L150 122 L160 111"
              fill="none"
              stroke="var(--accent-fg)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="72" cy="96" r="3" fill="var(--cyan)" fillOpacity="0.7" />
            <circle cx="206" cy="54" r="2.5" fill="var(--accent)" fillOpacity="0.8" />
            <circle cx="110" cy="176" r="2" fill="var(--cyan)" fillOpacity="0.55" />
          </svg>

          <div style={{ position: 'relative', zIndex: 1, maxWidth: 520 }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 500 }}>
              Selamat datang kembali,
            </span>
            <h2
              style={{
                fontSize: 26,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                marginTop: 2,
                lineHeight: 1.2,
              }}
            >
              {userName}
            </h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8, maxWidth: 460 }}>
              Periksa prompt secara lokal sebelum dikirim ke layanan AI. Tidak ada teks atau secret
              yang dikirim ke jaringan.
            </p>
          </div>

          <div style={{ position: 'relative', zIndex: 1, marginTop: 18 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onGoScanner}
              style={{ borderRadius: 999, paddingLeft: 14, paddingRight: 14 }}
            >
              Pindai prompt
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* Row 2: 3 Vision UI KPI Cards */}
      <section className="kpi-grid" aria-label="Metrik ringkas">
        <div className="kpi-card">
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Prompts scanned
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 72, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular">{formatNumber(kpis.scanned)}</div>
              )}
            </div>
            <span className="kpi-icon-tile" aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
          </div>
          <span className="kpi-note">Total simulasi dalam {TIME_RANGE_LABELS[range]}</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Sensitive data detected
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 54, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular">{formatNumber(kpis.detected)}</div>
              )}
            </div>
            <span className="kpi-icon-tile" aria-hidden="true">
              <Eye size={20} />
            </span>
          </div>
          <span className="kpi-note">Data sensitif terdeteksi (bukan kebocoran)</span>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Needs review
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 46, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular">{formatNumber(kpis.needsReview)}</div>
              )}
            </div>
            <span className="kpi-icon-tile" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
          </div>
          <span className="kpi-note">Menunggu tinjauan manual</span>
        </div>
      </section>

      {/* Row 3: Full-width Smooth Trend Area Chart */}
      <section aria-label="Grafik tren scan dan temuan">
        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Tren scan dan temuan</h2>
              <p className="card-desc">
                Perbandingan jumlah prompt dipindai dengan temuan data sensitif (
                {TIME_RANGE_LABELS[range]}).
              </p>
            </div>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 245, borderRadius: 14 }} aria-busy="true" />
          ) : (
            <TrendLineChart buckets={trendBuckets} />
          )}
        </div>
      </section>

      {/* Row 4: Scan Ratio Gauge (left) + Category Capsule/Bar Combo (right) */}
      <section className="vision-charts-grid" aria-label="Rasio scan dan jenis data terdeteksi">
        <div className="card gauge-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div>
            <h2 className="card-title">Rasio tanpa temuan pola</h2>
            <p className="card-desc">
              Simulasi lokal · {TIME_RANGE_LABELS[range]} (bukan jaminan produksi)
            </p>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 175, borderRadius: 16 }} aria-busy="true" />
          ) : (
            <ScanRatioGauge
              scanned={kpis.scanned}
              detected={kpis.detected}
              rangeLabel={TIME_RANGE_LABELS[range]}
            />
          )}
        </div>

        <div className="card">
          <div className="card-head">
            <div>
              <h2 className="card-title">Jenis data terdeteksi</h2>
              <p className="card-desc">
                Distribusi {formatNumber(rangedDetections.length)} temuan dalam{' '}
                {TIME_RANGE_LABELS[range]}. Klik baris untuk memfilter Detections.
              </p>
            </div>
          </div>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }} aria-busy="true">
              <div className="skeleton" style={{ height: 120, borderRadius: 16 }} />
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 24 }} />
              ))}
            </div>
          ) : (
            <CategoryBarChart
              data={categoryData}
              onSelectCategory={(cat) => onGoDetectionsFiltered(cat)}
            />
          )}
        </div>
      </section>

      {/* Row 4: Recent Findings Table (left wide) + Vertical Status Legend (right) */}
      <section className="vision-bottom-grid" aria-label="Temuan terbaru dan arti status">
        <div className="card card-flush">
          <div className="card-head" style={{ padding: '20px 22px 14px', marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Temuan terbaru</h2>
              <p className="card-desc">
                Cuplikan secret selalu disamarkan. Pilih ID atau baris untuk membuka detail aman.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setSimulatedError((prev) => !prev)}
                aria-pressed={simulatedError}
                style={{ fontSize: 12 }}
              >
                {simulatedError ? 'Hentikan uji error' : 'Uji state error'}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onGoDetectionsFiltered()}
              >
                Semua Detections
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            style={{
              padding: '0 22px 14px',
              display: 'flex',
              gap: 6,
              flexWrap: 'wrap',
              borderBottom: '1px solid var(--border)',
            }}
            role="group"
            aria-label="Filter status temuan terbaru"
          >
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className="sample-pill"
                translate={f.id === 'all' ? undefined : 'no'}
                style={
                  statusFilter === f.id
                    ? {
                        borderColor: 'var(--accent-border)',
                        background: 'var(--accent-soft)',
                        color: 'var(--accent-fg)',
                      }
                    : undefined
                }
                onClick={() => setStatusFilter(f.id)}
                aria-pressed={statusFilter === f.id}
              >
                {f.label}
              </button>
            ))}
          </div>

          {simulatedError ? (
            <div className="state-box" role="alert">
              <div
                className="state-icon"
                style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
              >
                <AlertTriangle size={20} aria-hidden="true" />
              </div>
              <h3>Gagal memuat daftar temuan terbaru (simulasi)</h3>
              <p>
                Ini adalah simulasi error state untuk evaluasi prototype. Data lokal Anda tetap aman
                di browser — klik coba lagi untuk memulihkan tampilan.
              </p>
              <button type="button" className="btn btn-sm btn-primary" onClick={handleRetry}>
                <RotateCcw size={14} aria-hidden="true" />
                Coba lagi
              </button>
            </div>
          ) : loading ? (
            <div
              style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}
              aria-busy="true"
            >
              <span className="sr-only">Memuat temuan terbaru…</span>
              {[1, 2, 3].map((i) => (
                <div key={i} className="skeleton" style={{ height: 38 }} />
              ))}
            </div>
          ) : tableRows.length === 0 ? (
            <div className="state-box">
              <div className="state-icon">
                <FilterX size={20} aria-hidden="true" />
              </div>
              <h3>
                {statusFilter === 'confirmed_leak'
                  ? 'Tidak ada Confirmed leak (0 temuan)'
                  : 'Tidak ada temuan untuk filter ini'}
              </h3>
              <p>
                {statusFilter === 'confirmed_leak'
                  ? 'Status Confirmed leak memerlukan bukti insiden dari sistem nyata dan tidak pernah dihasilkan oleh pemindaian lokal atau data demo biasa.'
                  : 'Ubah filter status atau rentang waktu untuk menampilkan temuan sintetis lainnya.'}
              </p>
              <button type="button" className="btn btn-sm" onClick={() => setStatusFilter('all')}>
                Reset filter
              </button>
            </div>
          ) : (
            <div className="table-wrap table-mobile-cards">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Waktu</th>
                    <th scope="col">Kategori &amp; ID</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Cuplikan tersamarkan</th>
                    <th scope="col">Aplikasi / Tujuan</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row) => (
                    <tr key={row.id} className="clickable" onClick={() => onOpenDetection(row.id)}>
                      <td
                        data-label="Waktu"
                        style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)' }}
                      >
                        {formatRelativeTime(row.hoursAgo)}
                      </td>
                      <td data-label="Kategori & ID">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetection(row.id);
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
                          aria-label={`Lihat detail ${row.id} kategori ${CATEGORY_META[row.category].label}`}
                        >
                          <span style={{ fontWeight: 600 }}>
                            {CATEGORY_META[row.category].label}
                          </span>
                          <span
                            className="mono"
                            translate="no"
                            style={{ fontSize: 11.5, color: 'var(--accent-fg)' }}
                          >
                            {row.id}
                          </span>
                        </button>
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
        </div>

        <aside className="card" aria-label="Arti status temuan" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card-head" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">Perbedaan status temuan</h2>
              <p className="card-desc">
                Pemindaian lokal tidak menyamakan temuan risiko dengan kebocoran terkonfirmasi.
              </p>
            </div>
          </div>
          <StatusLegend />
        </aside>
      </section>
    </>
  );
}
