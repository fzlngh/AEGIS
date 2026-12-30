import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { DailyBucket, DetectionCategory, SeverityLevel } from '../types';
import { SEVERITY_META, formatNumber } from '../data/demoData';
import { CATEGORY_META } from '../utils/scanner';

interface CategoryDatum {
  category: DetectionCategory;
  count: number;
}

interface Pt {
  x: number;
  y: number;
}

const CATEGORY_DEFAULT_SEVERITY: Record<DetectionCategory, SeverityLevel> = {
  api_key: 'critical',
  credentials: 'critical',
  identity_id: 'high',
  email: 'medium',
  phone: 'medium',
  internal_network: 'low',
};

const CAPSULE_GLOW_BY_SEVERITY: Record<SeverityLevel, string> = {
  critical: 'var(--critical)',
  high: 'var(--danger)',
  medium: 'var(--warning)',
  low: 'var(--cyan)',
};

/**
 * Monotone cubic Hermite spline (Fritsch-Carlson) so curves stay smooth
 * like Vision UI without overshooting below 0 or above the ceiling tick.
 */
function buildSmoothPath(points: Pt[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  if (n === 2) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} L ${points[1].x.toFixed(1)} ${points[1].y.toFixed(1)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x);
    dy.push(points[i + 1].y - points[i].y);
    m.push(dx[i] === 0 ? 0 : dy[i] / dx[i]);
  }

  const tangents = new Array<number>(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    tangents[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  }

  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        tangents[i] = t * a * m[i];
        tangents[i + 1] = t * b * m[i];
      }
    }
  }

  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const seg = dx[i] / 3;
    const cp1x = points[i].x + seg;
    const cp1y = points[i].y + tangents[i] * seg;
    const cp2x = points[i + 1].x - seg;
    const cp2y = points[i + 1].y - tangents[i + 1] * seg;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${points[i + 1].x.toFixed(1)} ${points[i + 1].y.toFixed(1)}`;
  }
  return d;
}

function polarToCartesian(cx: number, cy: number, r: number, deg: number): Pt {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export function AnimatedNumber({ value, duration = 1120 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }

    const startVal = fromRef.current;
    const delta = value - startVal;
    if (delta === 0) {
      setDisplay(value);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(startVal + delta * eased);
      setDisplay(next);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [value, duration]);

  return <>{formatNumber(display)}</>;
}

export function CategoryBarChart({
  data,
  onSelectCategory,
}: {
  data: CategoryDatum[];
  onSelectCategory?: (category: DetectionCategory) => void;
}) {
  const [activeCat, setActiveCat] = useState<DetectionCategory | null>(null);
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);

  if (total === 0) {
    return (
      <div className="state-box" style={{ padding: '28px 16px' }}>
        <p>Belum ada data temuan pada filter ini.</p>
      </div>
    );
  }

  const animKey = data.map((d) => `${d.category}:${d.count}`).join('|');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Vertical capsule bar chart with dark floating hover panel & bottom-up grow animation */}
      <div
        className="capsule-bars"
        style={{
          position: 'relative',
          background: 'var(--bg-subtle)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: '22px 14px 12px',
          display: 'grid',
          gridTemplateColumns: `repeat(${Math.max(1, data.length)}, minmax(0, 1fr))`,
          alignItems: 'end',
          gap: 10,
          minHeight: 146,
        }}
      >
        {data.map((item, idx) => {
          const meta = CATEGORY_META[item.category];
          const sev = CATEGORY_DEFAULT_SEVERITY[item.category];
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const heightPct = item.count === 0 ? 6 : Math.max(16, Math.round((item.count / max) * 100));
          const isHighlighted = activeCat === item.category;

          return (
            <div
              key={`cap-${item.category}`}
              onMouseEnter={() => setActiveCat(item.category)}
              onMouseLeave={() => setActiveCat(null)}
              onClick={() => onSelectCategory?.(item.category)}
              style={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 7,
                minWidth: 0,
                cursor: onSelectCategory ? 'pointer' : 'default',
              }}
            >
              {isHighlighted && (
                <div
                  className="snow-hover-panel snow-hover-panel--dark"
                  role="tooltip"
                  style={{
                    bottom: 'calc(100% + 4px)',
                    left: '50%',
                    transform: 'translateX(-50%)',
                  }}
                >
                  <div style={{ fontWeight: 650 }}>{meta.label}</div>
                  <div className="tabular" style={{ opacity: 0.85, fontSize: 11 }}>
                    {formatNumber(item.count)} temuan · {formatNumber(pct)}%
                  </div>
                </div>
              )}
              <span
                className="tabular"
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: isHighlighted ? 'var(--text)' : 'var(--text-subtle)',
                }}
              >
                {formatNumber(item.count)}
              </span>
              <div
                style={{
                  width: 24,
                  height: 78,
                  borderRadius: 999,
                  background: 'var(--surface-2)',
                  display: 'flex',
                  alignItems: 'flex-end',
                  overflow: 'hidden',
                }}
              >
                <div
                  key={`${animKey}-${item.category}`}
                  className="capsule-bar-fill"
                  style={{
                    width: '100%',
                    height: `${heightPct}%`,
                    borderRadius: 999,
                    background:
                      item.count === 0
                        ? 'var(--border)'
                        : CAPSULE_GLOW_BY_SEVERITY[sev],
                    opacity: item.count === 0 ? 0.45 : isHighlighted ? 1 : 0.88,
                    boxShadow:
                      item.count > 0 && isHighlighted
                        ? `0 0 12px ${CAPSULE_GLOW_BY_SEVERITY[sev]}`
                        : undefined,
                    animationDelay: `${idx * 55}ms`,
                    transition: 'background 160ms ease, opacity 160ms ease, box-shadow 160ms ease',
                  }}
                />
              </div>
              <span
                style={{
                  fontSize: 10.5,
                  color: isHighlighted ? 'var(--text)' : 'var(--text-subtle)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {meta.shortLabel}
              </span>
            </div>
          );
        })}
      </div>

      <div className="hbar-list" role="list" aria-label="Jumlah temuan menurut jenis data">
        {data.map((item, idx) => {
          const meta = CATEGORY_META[item.category];
          const sev = CATEGORY_DEFAULT_SEVERITY[item.category];
          const sevLabel = SEVERITY_META[sev].label;
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          const width = item.count === 0 ? 0 : Math.max(4, Math.round((item.count / max) * 100));

          return (
            <div key={item.category} role="listitem">
              <button
                type="button"
                className="hbar-row"
                onClick={() => onSelectCategory?.(item.category)}
                onMouseEnter={() => setActiveCat(item.category)}
                onMouseLeave={() => setActiveCat(null)}
                onFocus={() => setActiveCat(item.category)}
                onBlur={() => setActiveCat(null)}
                aria-label={`Lihat temuan ${meta.label}: ${formatNumber(item.count)} temuan (${formatNumber(pct)}%), risiko ${sevLabel}`}
                title={`Filter Detections berdasarkan ${meta.label}`}
              >
                <div className="hbar-meta">
                  <span
                    className="hbar-label"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}
                  >
                    <span
                      style={{
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {meta.label}
                    </span>
                    <span
                      className="badge badge-neutral"
                      translate="no"
                      style={{ fontSize: 10.5, padding: '1px 7px' }}
                    >
                      {sevLabel}
                    </span>
                  </span>
                  <span className="hbar-val tabular" style={{ whiteSpace: 'nowrap' }}>
                    {formatNumber(item.count)} ({formatNumber(pct)}%)
                  </span>
                </div>
                <div className="hbar-track" aria-hidden="true">
                  <div
                    key={`${animKey}-h-${item.category}`}
                    className="hbar-fill hbar-fill-anim"
                    style={{
                      width: `${width}%`,
                      background: item.count > 0 ? CAPSULE_GLOW_BY_SEVERITY[sev] : 'transparent',
                      animationDelay: `${idx * 65}ms`,
                    }}
                  />
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TrendLineChart({ buckets }: { buckets: DailyBucket[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [appeared, setAppeared] = useState(false);
  const chartWrapRef = useRef<HTMLDivElement | null>(null);
  const areaGradId = useId();
  const lineGradId = useId();
  const tableId = useId();
  const bucketsKey = buckets.map((b) => `${b.label}:${b.scans}:${b.detections}`).join('|');

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setAppeared(true);
      return;
    }
    setAppeared(false);
    const el = chartWrapRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setAppeared(true);
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [bucketsKey]);

  const totalScans = buckets.reduce((sum, b) => sum + b.scans, 0);
  const totalDetections = buckets.reduce((sum, b) => sum + b.detections, 0);

  if (buckets.length === 0) {
    return (
      <div className="state-box" style={{ padding: '28px 16px' }}>
        <p>Belum ada data tren untuk rentang waktu ini.</p>
      </div>
    );
  }

  const width = 960;
  const height = 210;
  const pad = { top: 18, right: 22, bottom: 30, left: 42 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(5, ...buckets.map((b) => Math.max(b.scans, b.detections)));
  const stepUnit = rawMax <= 15 ? 5 : rawMax <= 60 ? 10 : 50;
  const niceMax = Math.ceil(rawMax / stepUnit) * stepUnit;
  const xStep = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;

  const toX = (i: number) => pad.left + (buckets.length > 1 ? i * xStep : plotW / 2);
  const toY = (v: number) => pad.top + plotH - (v / niceMax) * plotH;

  const scanPoints: Pt[] = buckets.map((b, i) => ({ x: toX(i), y: toY(b.scans) }));
  const detPoints: Pt[] = buckets.map((b, i) => ({ x: toX(i), y: toY(b.detections) }));

  const scansPath = buildSmoothPath(scanPoints);
  const baseLineY = (pad.top + plotH).toFixed(1);
  const scansArea = `${scansPath} L ${scanPoints[scanPoints.length - 1].x.toFixed(1)} ${baseLineY} L ${scanPoints[0].x.toFixed(1)} ${baseLineY} Z`;
  const detPath = buildSmoothPath(detPoints);

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const uniqueTicks = Array.from(new Set(ticks));
  const activeIdx = focusedIdx ?? hoveredIdx;
  const active = activeIdx !== null ? buckets[activeIdx] : null;
  const summaryText = `Grafik tren: total ${formatNumber(totalScans)} prompts scanned dan ${formatNumber(totalDetections)} sensitive data detected dalam ${buckets.length} periode.`;

  return (
    <div>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 10,
          minHeight: 26,
          flexWrap: 'wrap',
        }}
      >
        <div className="trend-legend" style={{ flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
              <line x1="0" y1="5" x2="22" y2="5" stroke="var(--cyan)" strokeWidth="2.6" />
              <circle cx="11" cy="5" r="3" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.8" />
            </svg>
            <span translate="no">Prompts scanned</span>
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <svg width="22" height="10" viewBox="0 0 22 10" aria-hidden="true">
              <line
                x1="0"
                y1="5"
                x2="22"
                y2="5"
                stroke="var(--warning)"
                strokeWidth="2.2"
                strokeDasharray="4 3"
              />
              <polygon
                points="11,1.5 14.5,5 11,8.5 7.5,5"
                fill="var(--surface)"
                stroke="var(--warning)"
                strokeWidth="1.6"
              />
            </svg>
            <span translate="no">Sensitive data detected</span>
          </span>
        </div>

        <span
          className="mono tabular"
          aria-live="polite"
          style={{
            fontSize: 11.5,
            padding: '2px 9px',
            borderRadius: 999,
            background: active ? 'var(--accent-soft)' : 'transparent',
            border: active ? '1px solid var(--accent-border)' : '1px solid transparent',
            color: active ? 'var(--accent-fg)' : 'var(--text-subtle)',
          }}
        >
          {active
            ? `${active.label}: ${formatNumber(active.scans)} scan · ${formatNumber(active.detections)} temuan`
            : 'Arahkan atau Tab ke titik data'}
        </span>
      </div>

      <div ref={chartWrapRef} style={{ position: 'relative', overflowX: 'auto' }}>
        {active && activeIdx !== null && (
          <div
            className="snow-hover-panel snow-hover-panel--surface"
            role="status"
            aria-live="polite"
            style={{
              top: 4,
              left: `${Math.min(82, Math.max(18, (toX(activeIdx) / width) * 100))}%`,
              transform: 'translateX(-50%)',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: 3 }}>{active.label}</div>
            <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)' }} />
              <span>Prompts scanned:</span>
              <strong style={{ color: 'var(--text)' }}>{formatNumber(active.scans)}</strong>
            </div>
            <div className="tabular" style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--text-muted)' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--warning)' }} />
              <span>Sensitive data:</span>
              <strong style={{ color: 'var(--text)' }}>{formatNumber(active.detections)}</strong>
            </div>
          </div>
        )}
        <svg
          key={appeared ? `${bucketsKey}-in` : `${bucketsKey}-wait`}
          viewBox={`0 0 ${width} ${height}`}
          style={{ width: '100%', minWidth: 640, height: 'auto', display: 'block', overflow: 'visible' }}
          role="group"
          aria-label={summaryText}
        >
        <defs>
          <linearGradient id={areaGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.44" />
            <stop offset="55%" stopColor="var(--cyan)" stopOpacity="0.14" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id={lineGradId} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--accent)" />
            <stop offset="55%" stopColor="var(--cyan)" />
            <stop offset="100%" stopColor="var(--accent)" />
          </linearGradient>
        </defs>

        {uniqueTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeDasharray={tick === 0 ? undefined : '4 5'}
              />
              <text
                x={pad.left - 10}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--text-subtle)"
              >
                {formatNumber(tick)}
              </text>
            </g>
          );
        })}

        <path
          className={appeared ? 'chart-area-fade' : undefined}
          style={appeared ? undefined : { opacity: 0 }}
          d={scansArea}
          fill={`url(#${areaGradId})`}
        />
        <path
          className={appeared ? 'chart-line-draw' : undefined}
          pathLength={1}
          d={scansPath}
          fill="none"
          stroke={`url(#${lineGradId})`}
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={appeared ? undefined : { strokeDasharray: 1, strokeDashoffset: 1 }}
        />
        <path
          className={appeared ? 'chart-line-draw' : undefined}
          pathLength={1}
          d={detPath}
          fill="none"
          stroke="var(--warning)"
          strokeWidth="2.2"
          strokeDasharray="6 4"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={
            appeared
              ? { animationDelay: '120ms' }
              : { strokeDasharray: 1, strokeDashoffset: 1 }
          }
        />

        <g aria-label="Titik data interaktif">
          {buckets.map((b, i) => {
            const x = scanPoints[i].x;
            const scanY = scanPoints[i].y;
            const detY = detPoints[i].y;
            const isActive = activeIdx === i;
            const isKeyboardFocused = focusedIdx === i;
            const ds = isActive ? 5.5 : 4;
            const diamondPoints = `${x},${detY - ds} ${x + ds},${detY} ${x},${detY + ds} ${x - ds},${detY}`;

            return (
              <g
                key={`${b.label}-${i}`}
                tabIndex={0}
                aria-label={`${b.label}: ${formatNumber(b.scans)} prompts scanned, ${formatNumber(b.detections)} sensitive data detected`}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={(e) => {
                  setHoveredIdx(i);
                  try {
                    if (e.currentTarget.matches(':focus-visible')) {
                      setFocusedIdx(i);
                    }
                  } catch {
                    setFocusedIdx(i);
                  }
                }}
                onBlur={() => {
                  setFocusedIdx(null);
                  setHoveredIdx(null);
                }}
                style={{ outline: 'none', cursor: 'pointer' }}
              >
                {isActive && (
                  <line
                    x1={x}
                    x2={x}
                    y1={pad.top}
                    y2={pad.top + plotH}
                    stroke={isKeyboardFocused ? 'var(--accent)' : 'var(--border-strong)'}
                    strokeWidth={isKeyboardFocused ? '1.5' : '1'}
                    strokeDasharray="3 3"
                  />
                )}
                <rect
                  x={x - Math.max(18, xStep / 2)}
                  y={pad.top}
                  width={Math.max(36, xStep)}
                  height={plotH + 22}
                  fill="transparent"
                />
                {isKeyboardFocused && (
                  <circle
                    cx={x}
                    cy={scanY}
                    r={11}
                    fill="var(--accent-soft)"
                    stroke="var(--accent)"
                    strokeWidth="2"
                  />
                )}
                <circle
                  cx={x}
                  cy={scanY}
                  r={isActive ? 5.5 : 3.5}
                  fill="var(--surface)"
                  stroke={isActive ? 'var(--cyan)' : 'var(--accent)'}
                  strokeWidth="2.2"
                />
                <polygon
                  points={diamondPoints}
                  fill="var(--surface)"
                  stroke="var(--warning)"
                  strokeWidth="2"
                />
                <text
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fill={isActive ? 'var(--text)' : 'var(--text-subtle)'}
                  fontWeight={isActive ? '650' : '400'}
                >
                  {b.label}
                </text>
              </g>
            );
          })}
        </g>
        </svg>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginTop: 8,
          flexWrap: 'wrap',
        }}
      >
        <span className="tabular" style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
          Total: {formatNumber(totalScans)} scan · {formatNumber(totalDetections)} temuan
        </span>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          aria-expanded={showTable}
          aria-controls={tableId}
          onClick={() => setShowTable((prev) => !prev)}
        >
          {showTable ? (
            <>
              Sembunyikan tabel data
              <ChevronUp size={14} aria-hidden="true" />
            </>
          ) : (
            <>
              Lihat tabel data
              <ChevronDown size={14} aria-hidden="true" />
            </>
          )}
        </button>
      </div>

      <div id={tableId} className={showTable ? 'chart-data-summary' : 'sr-only'}>
        <table className={showTable ? 'data-table' : undefined}>
          <caption className="sr-only">
            Ringkasan angka prompts scanned dan sensitive data detected per periode
          </caption>
          <thead>
            <tr>
              <th scope="col">Periode</th>
              <th scope="col" translate="no">
                Prompts scanned
              </th>
              <th scope="col" translate="no">
                Sensitive data detected
              </th>
            </tr>
          </thead>
          <tbody>
            {buckets.map((b, i) => (
              <tr key={`row-${b.label}-${i}`}>
                <td>{b.label}</td>
                <td className="tabular">{formatNumber(b.scans)}</td>
                <td className="tabular">{formatNumber(b.detections)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ScanRatioGauge({
  scanned,
  detected,
  rangeLabel,
}: {
  scanned: number;
  detected: number;
  rangeLabel: string;
}) {
  const gradId = useId();
  const [appeared, setAppeared] = useState(false);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const cleanCount = Math.max(0, scanned - detected);
  const ratio = scanned > 0 ? Math.max(0, Math.min(100, Math.round((cleanCount / scanned) * 100))) : 0;

  useEffect(() => {
    setAppeared(false);
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      const id = window.requestAnimationFrame(() => setAppeared(true));
      return () => window.cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setAppeared(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [scanned, detected]);

  const cx = 108;
  const cy = 98;
  const r = 74;
  const start = polarToCartesian(cx, cy, r, 180);
  const end = polarToCartesian(cx, cy, r, 0);
  const arcPath = `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 0 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
  const arcLen = Math.PI * r;
  const targetOffset = arcLen * (1 - ratio / 100);

  return (
    <div ref={hostRef} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%', gap: 8 }}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 290,
          aspectRatio: '216 / 120',
        }}
      >
        <svg
          viewBox="0 0 216 120"
          style={{ width: '100%', height: '100%', display: 'block' }}
          role="img"
          aria-label={`Rasio simulasi tanpa temuan pola: ${formatNumber(ratio)} persen (${formatNumber(cleanCount)} dari ${formatNumber(scanned)} prompt dalam ${rangeLabel})`}
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="100%" stopColor="var(--cyan)" />
            </linearGradient>
          </defs>
          <path
            d={arcPath}
            fill="none"
            stroke="var(--border-strong)"
            strokeWidth="20"
            strokeLinecap="round"
          />
          <path
            d={arcPath}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth="20"
            strokeLinecap="round"
            strokeDasharray={arcLen.toFixed(2)}
            strokeDashoffset={(appeared ? targetOffset : arcLen).toFixed(2)}
            style={{
              transition: 'stroke-dashoffset 1260ms var(--ease-out)',
            }}
          />
        </svg>

        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: '50%',
            bottom: 12,
            transform: 'translateX(-50%)',
            textAlign: 'center',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <div className="tabular" style={{ fontSize: 30, fontWeight: 700, lineHeight: 1.05, color: 'var(--text)' }}>
            <AnimatedNumber value={ratio} />%
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 2 }}>
            {formatNumber(cleanCount)} / {formatNumber(scanned)} prompt
          </div>
        </div>
      </div>

      <div
        aria-label="Legenda rasio prompt"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexWrap: 'wrap',
          gap: '6px 14px',
          fontSize: 12,
          color: 'var(--text-muted)',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)' }} />
          <span>Bersih</span>
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--border-strong)' }} />
          <span>Temuan</span>
        </span>
      </div>
    </div>
  );
}

export function PolicyRingGauge({
  activeCount,
  totalCount,
}: {
  activeCount: number;
  totalCount: number;
}) {
  const gradId = useId();
  const safeTotal = Math.max(1, totalCount);
  const ratio = Math.max(0, Math.min(1, activeCount / safeTotal));
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div style={{ position: 'relative', width: 112, height: 112, flexShrink: 0, margin: '0 auto' }}>
      <svg
        viewBox="0 0 116 116"
        style={{ width: '100%', height: '100%', display: 'block' }}
        role="img"
        aria-label={`${formatNumber(activeCount)} dari ${formatNumber(totalCount)} aturan kebijakan demo aktif`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--success)" />
            <stop offset="100%" stopColor="var(--cyan)" />
          </linearGradient>
        </defs>
        <circle
          cx="58"
          cy="58"
          r={r}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth="10"
        />
        <circle
          cx="58"
          cy="58"
          r={r}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference.toFixed(1)}
          strokeDashoffset={dashOffset.toFixed(1)}
          transform="rotate(-90 58 58)"
          style={{ transition: 'stroke-dashoffset 420ms var(--ease-out)' }}
        />
      </svg>

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontSize: 10, color: 'var(--text-subtle)', fontWeight: 500 }}>
          Aturan aktif
        </span>
        <span
          className="tabular"
          style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.15, letterSpacing: '-0.03em' }}
        >
          {formatNumber(activeCount)}/{formatNumber(totalCount)}
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>Simulasi</span>
      </div>
    </div>
  );
}
