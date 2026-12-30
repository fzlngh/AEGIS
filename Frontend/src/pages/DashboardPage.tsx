import { useEffect, useMemo, useRef, useState } from 'react';
import welcomeHeroImg from '../assets/welcome-hero.jpg';
import {
  AlertTriangle,
  ArrowRight,
  Eye,
  FilterX,
  Info,
  RotateCcw,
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
  AnimatedNumber,
  CategoryBarChart,
  ScanRatioGauge,
  TrendLineChart,
} from '../components/Charts';
import { SeverityBadge, StatusBadge } from '../components/Badges';
import { StatusLegend } from '../components/StatusLegend';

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
  onOpenDetection,
  onGoDetectionsFiltered,
}: {
  detections: DetectionRecord[];
  userName: string;
  workspaceId: string;
  workspaceName: string;
  onOpenDetection: (id: string) => void;
  onGoDetectionsFiltered: (category?: DetectionCategory) => void;
}) {
  const range: TimeRange = '7d';
  const [statusFilter, setStatusFilter] = useState<'all' | DetectionStatus>('all');
  const [showStatusInfo, setShowStatusInfo] = useState(false);
  const [loading, setLoading] = useState(false);
  const [simulatedError, setSimulatedError] = useState(false);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (targets.length === 0) return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15 },
    );
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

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

  const severityCounts = useMemo(() => {
    const counts = { critical: 0, high: 0, medium: 0, low: 0 };
    for (const d of rangedDetections) counts[d.severity] += 1;
    return counts;
  }, [rangedDetections]);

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
          data-reveal="up"
          style={{
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            minHeight: 320,
            padding: '32px 30px',
            border: 'none',
          }}
        >
          {/* Seamless ambient continuation of the sky/trees/grass behind the left text */}
          <img
            src={welcomeHeroImg}
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'left 48%',
              filter: 'blur(12px)',
              transform: 'translateZ(0) scale(1.08)',
              pointerEvents: 'none',
            }}
          />
          {/* Sharp robot portrait anchored to the right and framed from antenna to hips */}
          <img
            src={welcomeHeroImg}
            alt=""
            aria-hidden="true"
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              width: '48%',
              minWidth: 320,
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 49%',
              maskImage: 'linear-gradient(90deg, transparent 0%, black 22%, black 100%)',
              WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 22%, black 100%)',
              pointerEvents: 'none',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(90deg, rgba(6, 11, 38, 0.72) 0%, rgba(6, 11, 38, 0.44) 45%, rgba(6, 11, 38, 0.08) 70%, rgba(6, 11, 38, 0) 100%)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ position: 'relative', zIndex: 1, maxWidth: 460 }}>
            <h2
              style={{
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: '-0.025em',
                lineHeight: 1.2,
                color: '#ffffff',
                textShadow: '0 2px 12px rgba(6, 11, 38, 0.35)',
              }}
            >
              Selamat datang kembali, {userName}!
            </h2>
            <p
              style={{
                fontSize: 13.5,
                lineHeight: 1.55,
                color: 'rgba(255, 255, 255, 0.92)',
                marginTop: 14,
                paddingLeft: 12,
                borderLeft: '3px solid var(--pg-cyan-400)',
                textShadow: '0 1px 6px rgba(6, 11, 38, 0.3)',
              }}
            >
              Pantau ringkasan temuan data sensitif sintetis untuk workspace{' '}
              <strong>{workspaceName}</strong>. Tidak ada teks atau secret yang dikirim ke jaringan.
            </p>
          </div>
        </div>
      </section>

      {/* Row 2: 3 Vision UI KPI Cards */}
      <section className="kpi-grid" aria-label="Metrik ringkas">
        <div className="kpi-card" data-reveal="left" style={{ transitionDelay: '60ms' }}>
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Prompts scanned
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 72, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular"><AnimatedNumber value={kpis.scanned} /></div>
              )}
            </div>
            <span className="kpi-icon-tile" aria-hidden="true">
              <ShieldCheck size={20} />
            </span>
          </div>
          <span className="kpi-note">Total simulasi dalam {TIME_RANGE_LABELS[range]}</span>
        </div>

        <div className="kpi-card" data-reveal="up" style={{ transitionDelay: '110ms' }}>
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Sensitive data detected
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 54, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular"><AnimatedNumber value={kpis.detected} /></div>
              )}
            </div>
            <span className="kpi-icon-tile" aria-hidden="true">
              <Eye size={20} />
            </span>
          </div>
          <span className="kpi-note">Data sensitif terdeteksi (bukan kebocoran)</span>
        </div>

        <div className="kpi-card" data-reveal="right" style={{ transitionDelay: '160ms' }}>
          <div className="kpi-top">
            <div style={{ minWidth: 0 }}>
              <span className="kpi-label" translate="no">
                Needs review
              </span>
              {loading ? (
                <div className="skeleton" style={{ height: 30, width: 46, marginTop: 6 }} aria-hidden="true" />
              ) : (
                <div className="kpi-value tabular"><AnimatedNumber value={kpis.needsReview} /></div>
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
        <div className="card" data-reveal="up">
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
            <div className="skeleton" style={{ height: 220, borderRadius: 14 }} aria-busy="true" />
          ) : (
            <TrendLineChart buckets={trendBuckets} />
          )}
        </div>
      </section>

      {/* Row 4: Scan Ratio Gauge (left) + Category Capsule/Bar Combo (right) */}
      <section className="vision-charts-grid" aria-label="Rasio scan dan jenis data terdeteksi">
        <div className="card gauge-card" data-reveal="left" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <h2 className="card-title">Rasio tanpa temuan pola</h2>
            <p className="card-desc">
              Simulasi lokal · {TIME_RANGE_LABELS[range]} (bukan jaminan produksi)
            </p>
          </div>
          {loading ? (
            <div className="skeleton" style={{ height: 175, borderRadius: 16 }} aria-busy="true" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: 1, justifyContent: 'center' }}>
              <ScanRatioGauge
                scanned={kpis.scanned}
                detected={kpis.detected}
                rangeLabel={TIME_RANGE_LABELS[range]}
              />

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                {(['critical', 'high', 'medium', 'low'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => onGoDetectionsFiltered()}
                    style={{
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '8px 4px',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      cursor: 'pointer',
                    }}
                  >
                    <SeverityBadge severity={sev} />
                    <span className="tabular" style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>
                      {formatNumber(severityCounts[sev])}
                    </span>
                  </button>
                ))}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
                {[
                  { label: 'Bersih', value: Math.max(0, kpis.scanned - kpis.detected) },
                  { label: 'Temuan', value: kpis.detected },
                  { label: 'Review', value: kpis.needsReview },
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: 12,
                      padding: '10px 8px',
                      textAlign: 'center',
                    }}
                  >
                    <div className="tabular" style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.15 }}>
                      {formatNumber(s.value)}
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
                  </div>
                ))}
              </div>

              <p style={{ fontSize: 11.5, color: 'var(--text-subtle)', textAlign: 'center' }}>
                Persentase dihitung dari prompt tanpa temuan pola lokal.
              </p>
            </div>
          )}
        </div>

        <div className="card" data-reveal="right" style={{ transitionDelay: '80ms' }}>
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

      {/* Row 4: Full-width Recent Findings Table with hover status legend popover */}
      <section className="vision-bottom-grid" aria-label="Temuan terbaru dan arti status">
        <div className="card card-flush" data-reveal="up" style={{ overflow: 'visible' }}>
          <div className="card-head" style={{ padding: '20px 22px 14px', marginBottom: 0 }}>
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, position: 'relative' }}>
                <h2 className="card-title">Temuan terbaru</h2>
                <div
                  style={{ position: 'relative', display: 'inline-flex' }}
                  onMouseEnter={() => setShowStatusInfo(true)}
                  onMouseLeave={() => setShowStatusInfo(false)}
                >
                  <button
                    type="button"
                    aria-label="Penjelasan perbedaan status temuan"
                    aria-expanded={showStatusInfo}
                    onFocus={() => setShowStatusInfo(true)}
                    onBlur={() => setShowStatusInfo(false)}
                    onClick={() => setShowStatusInfo((prev) => !prev)}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      border: '1px solid var(--border-strong)',
                      background: showStatusInfo ? 'var(--accent-soft)' : 'var(--surface-2)',
                      color: showStatusInfo ? 'var(--accent-fg)' : 'var(--text-muted)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <Info size={13} aria-hidden="true" />
                  </button>
                  {showStatusInfo && (
                    <div
                      role="tooltip"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 10px)',
                        left: 0,
                        width: 360,
                        maxWidth: 'calc(100vw - 48px)',
                        padding: 16,
                        borderRadius: 16,
                        background: 'var(--popover-bg)',
                        border: '1px solid var(--border-strong)',
                        boxShadow: 'var(--shadow-lg)',
                        zIndex: 50,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 12,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text)' }}>
                          Perbedaan status temuan
                        </div>
                        <p style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
                          Pemindaian lokal tidak menyamakan temuan risiko dengan kebocoran terkonfirmasi.
                        </p>
                      </div>
                      <StatusLegend />
                    </div>
                  )}
                </div>
              </div>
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
      </section>
    </>
  );
}
