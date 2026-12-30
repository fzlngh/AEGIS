import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import type { ThemeMode } from '../types';
import { DemoBadge } from './Badges';
import { SeverityBadge, StatusBadge } from './Badges';

interface TunnelPalette {
  bg: string;
  wallDark: string;
  stops: Array<[number, number, number]>;
  isLight: boolean;
}

function parseColorToRgb(raw: string, fallback: [number, number, number]): [number, number, number] {
  const s = raw.trim();
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    if (full.length === 6) {
      const n = Number.parseInt(full, 16);
      if (!Number.isNaN(n)) return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
  }
  const m = s.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return fallback;
}

function readPalette(theme: ThemeMode, root?: HTMLElement | null): TunnelPalette {
  const cs = getComputedStyle(root ?? document.documentElement);
  const blue = parseColorToRgb(cs.getPropertyValue('--tunnel-blue'), [0, 117, 255]);
  const cyan = parseColorToRgb(cs.getPropertyValue('--tunnel-cyan'), [44, 217, 255]);
  const indigo = parseColorToRgb(cs.getPropertyValue('--tunnel-indigo'), [94, 92, 230]);
  const magenta = parseColorToRgb(cs.getPropertyValue('--tunnel-magenta'), [184, 77, 255]);
  const bgRaw = cs.getPropertyValue('--bg').trim();
  return {
    bg: bgRaw || (theme === 'light' ? 'rgb(10, 18, 52)' : 'rgb(6, 11, 38)'),
    wallDark: theme === 'light' ? 'rgba(10, 18, 52, 0.72)' : 'rgba(6, 11, 38, 0.76)',
    stops: [blue, indigo, magenta, cyan],
    isLight: theme === 'light',
  };
}

function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function sampleStops(
  stops: Array<[number, number, number]>,
  u: number,
): [number, number, number] {
  const wrapped = ((u % 1) + 1) % 1;
  const scaled = wrapped * stops.length;
  const i = Math.floor(scaled);
  const f = scaled - i;
  return lerpRgb(stops[i % stops.length], stops[(i + 1) % stops.length], f);
}

function rgba(rgb: [number, number, number], alpha: number): string {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

interface Pt2 {
  x: number;
  y: number;
}

interface Particle {
  angle: number;
  radius: number;
  z: number;
  speedMul: number;
  colorOffset: number;
}

const FRAME_COUNT = 18;
const MAX_Z = 22;
const MIN_Z = 0.55;
const STEP_Z = (MAX_Z - MIN_Z) / FRAME_COUNT;
const BASE_ANGLES = [-Math.PI / 2, -Math.PI / 2 + (2 * Math.PI) / 3, -Math.PI / 2 + (4 * Math.PI) / 3];
const PARTICLE_COUNT = 42;

function createParticles(): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i += 1) {
    // Deterministic seeded spread so static reduced-motion frame looks balanced.
    const s = (i * 0.6180339887) % 1;
    out.push({
      angle: ((i * 2.399963) % (Math.PI * 2)),
      radius: 1.05 + (s * 1.15),
      z: MIN_Z + ((i / PARTICLE_COUNT) * (MAX_Z - MIN_Z)),
      speedMul: 1.6 + ((i % 5) * 0.35),
      colorOffset: s,
    });
  }
  return out;
}

export function AuthTunnel({ theme }: { theme: ThemeMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const pausedRef = useRef(paused);
  const scheduleRef = useRef<() => void>(() => {});

  useEffect(() => {
    pausedRef.current = paused;
    if (!paused) {
      scheduleRef.current();
    }
  }, [paused]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setPaused(true);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let palette = readPalette(theme, wrap);
    let width = 1;
    let height = 1;
    let rafId = 0;
    let lastTs = 0;
    let disposed = false;

    // World animation state preserved across pause/resume.
    let travel = 0;
    let roll = 0.24;
    let clock = 0;
    const particles = createParticles();

    function resize() {
      if (!wrap || !canvas || !ctx) return;
      const rect = wrap.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame();
    }

    function projectTriangle(
      z: number,
      radius: number,
      angleOffset: number,
      camX: number,
      camY: number,
      focal: number,
      cx: number,
      cy: number,
    ): [Pt2, Pt2, Pt2] {
      const pts: Pt2[] = [];
      for (let i = 0; i < 3; i += 1) {
        const a = BASE_ANGLES[i] + angleOffset;
        const wx = Math.cos(a) * radius - camX;
        const wy = Math.sin(a) * radius - camY;
        const inv = focal / z;
        pts.push({ x: cx + wx * inv, y: cy + wy * inv });
      }
      return pts as [Pt2, Pt2, Pt2];
    }

    function strokeTriangle(pts: [Pt2, Pt2, Pt2]) {
      ctx!.beginPath();
      ctx!.moveTo(pts[0].x, pts[0].y);
      ctx!.lineTo(pts[1].x, pts[1].y);
      ctx!.lineTo(pts[2].x, pts[2].y);
      ctx!.closePath();
      ctx!.stroke();
    }

    function drawFrame() {
      if (!ctx) return;
      const cx = width * 0.5;
      const cy = height * 0.52;
      const focal = Math.min(width, height) * 0.86;
      const camX = Math.sin(clock * 0.42) * 0.24;
      const camY = Math.cos(clock * 0.31) * 0.18;

      // Always keep tunnel backdrop rich deep cosmic navy so neon corridor reads sharply.
      const bgGrad = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(width, height) * 0.02,
        cx,
        cy,
        Math.max(width, height) * 0.85,
      );
      bgGrad.addColorStop(0, rgba(palette.stops[1], 0.42));
      bgGrad.addColorStop(0.28, 'rgba(13, 12, 48, 0.96)');
      bgGrad.addColorStop(0.68, 'rgba(6, 11, 38, 0.99)');
      bgGrad.addColorStop(1, 'rgb(4, 7, 26)');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Subtle glowing vanishing-point halo.
      const corePulse = 0.28 + Math.sin(clock * 1.4) * 0.06;
      const coreGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.min(width, height) * 0.32);
      coreGrad.addColorStop(0, rgba(palette.stops[3], corePulse));
      coreGrad.addColorStop(0.42, rgba(palette.stops[0], corePulse * 0.55));
      coreGrad.addColorStop(1, 'rgba(6, 11, 38, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(0, 0, width, height);

      // Build depth-sorted frames back-to-front.
      const baseShift = Math.floor(travel / STEP_Z);
      const frac = (travel % STEP_Z) / STEP_Z;

      const frames: Array<{
        z: number;
        depthT: number;
        color: [number, number, number];
        outer: [Pt2, Pt2, Pt2];
        inner: [Pt2, Pt2, Pt2];
        index: number;
      }> = [];

      for (let i = FRAME_COUNT - 1; i >= 0; i -= 1) {
        const z = MIN_Z + (i + (1 - frac)) * STEP_Z;
        if (z <= 0.35) continue;
        const depthT = Math.min(1, Math.max(0, (z - MIN_Z) / (MAX_Z - MIN_Z)));
        const idx = i + baseShift;
        const color = sampleStops(palette.stops, idx * 0.095 + clock * 0.04);
        const angle = roll + depthT * 0.65;
        const outer = projectTriangle(z, 2.55, angle, camX, camY, focal, cx, cy);
        const inner = projectTriangle(z, 2.15, angle, camX, camY, focal, cx, cy);
        frames.push({ z, depthT, color, outer, inner, index: idx });
      }

      // Draw tunnel side walls & structural truss rails between consecutive frames.
      for (let k = 0; k < frames.length - 1; k += 1) {
        const far = frames[k];
        const near = frames[k + 1];
        const fade = Math.pow(1 - far.depthT, 1.35);

        // Dark architectural wall facets with alternating depth band tint.
        for (let e = 0; e < 3; e += 1) {
          const n = (e + 1) % 3;
          ctx.beginPath();
          ctx.moveTo(far.outer[e].x, far.outer[e].y);
          ctx.lineTo(far.outer[n].x, far.outer[n].y);
          ctx.lineTo(near.outer[n].x, near.outer[n].y);
          ctx.lineTo(near.outer[e].x, near.outer[e].y);
          ctx.closePath();
          const tintAlpha = far.index % 2 === 0 ? 0.065 * fade : 0.025 * fade;
          ctx.fillStyle = rgba(far.color, tintAlpha);
          ctx.fill();
        }

        // Longitudinal outer/inner corner rails + truss rungs.
        ctx.lineCap = 'round';
        for (let e = 0; e < 3; e += 1) {
          const railAlpha = 0.22 + fade * 0.42;
          ctx.strokeStyle = rgba(near.color, railAlpha * 0.55);
          ctx.lineWidth = Math.max(0.8, (1 - far.depthT) * 2.4);
          ctx.beginPath();
          ctx.moveTo(far.outer[e].x, far.outer[e].y);
          ctx.lineTo(near.outer[e].x, near.outer[e].y);
          ctx.stroke();

          ctx.strokeStyle = rgba(near.color, railAlpha);
          ctx.lineWidth = Math.max(0.7, (1 - far.depthT) * 1.9);
          ctx.beginPath();
          ctx.moveTo(far.inner[e].x, far.inner[e].y);
          ctx.lineTo(near.inner[e].x, near.inner[e].y);
          ctx.stroke();

          // Cross-brace diagonal truss rung on every edge.
          if (far.index % 2 === 0) {
            const next = (e + 1) % 3;
            const midFarX = (far.inner[e].x + far.inner[next].x) * 0.5;
            const midFarY = (far.inner[e].y + far.inner[next].y) * 0.5;
            const midNearX = (near.inner[e].x + near.inner[next].x) * 0.5;
            const midNearY = (near.inner[e].y + near.inner[next].y) * 0.5;
            ctx.strokeStyle = rgba(near.color, fade * 0.34);
            ctx.lineWidth = Math.max(0.6, (1 - far.depthT) * 1.3);
            ctx.beginPath();
            ctx.moveTo(midFarX, midFarY);
            ctx.lineTo(midNearX, midNearY);
            ctx.stroke();
          }
        }
      }

      // Draw glowing dual-stroke triangular neon portal frames.
      ctx.lineJoin = 'round';
      for (let k = 0; k < frames.length; k += 1) {
        const f = frames[k];
        const proximity = 1 - f.depthT;
        const alpha = Math.min(1, Math.pow(proximity, 1.1) * 1.15);
        const coreWidth = 0.8 + proximity * proximity * 3.8;

        // Truss struts between outer and inner triangles.
        ctx.strokeStyle = rgba(f.color, alpha * 0.48);
        ctx.lineWidth = Math.max(0.7, coreWidth * 0.5);
        for (let e = 0; e < 3; e += 1) {
          ctx.beginPath();
          ctx.moveTo(f.outer[e].x, f.outer[e].y);
          ctx.lineTo(f.inner[e].x, f.inner[e].y);
          ctx.stroke();
        }

        // Wide outer ambient neon bloom (layered strokes avoid expensive shadowBlur).
        ctx.strokeStyle = rgba(f.color, alpha * 0.16);
        ctx.lineWidth = coreWidth * 5.2;
        strokeTriangle(f.inner);

        ctx.strokeStyle = rgba(f.color, alpha * 0.34);
        ctx.lineWidth = coreWidth * 2.5;
        strokeTriangle(f.inner);

        // Crisp luminous inner neon filament.
        ctx.strokeStyle = rgba(lerpRgb(f.color, [255, 255, 255], 0.52), alpha * 0.94);
        ctx.lineWidth = coreWidth;
        strokeTriangle(f.inner);

        // Subtle outer architectural rim.
        ctx.strokeStyle = rgba(f.color, alpha * 0.38);
        ctx.lineWidth = Math.max(0.65, coreWidth * 0.45);
        strokeTriangle(f.outer);
      }

      // Rushing luminous particle streaks toward camera.
      ctx.lineCap = 'round';
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const zNear = Math.max(MIN_Z * 0.65, p.z - 0.85);
        const zFar = p.z;
        const angle = p.angle + roll + (zFar / MAX_Z) * 0.4;
        const wx = Math.cos(angle) * p.radius - camX;
        const wy = Math.sin(angle) * p.radius - camY;
        const x1 = cx + (wx / zFar) * focal;
        const y1 = cy + (wy / zFar) * focal;
        const x2 = cx + (wx / zNear) * focal;
        const y2 = cy + (wy / zNear) * focal;
        const prox = 1 - Math.min(1, (zFar - MIN_Z) / (MAX_Z - MIN_Z));
        const col = sampleStops(palette.stops, p.colorOffset + clock * 0.08);
        ctx.strokeStyle = rgba(lerpRgb(col, [255, 255, 255], 0.4), prox * 0.68);
        ctx.lineWidth = Math.max(0.7, prox * 2.2);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }

    function scheduleFrame() {
      if (disposed || rafId !== 0 || pausedRef.current || document.hidden) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(step);
    }

    function step(ts: number) {
      rafId = 0;
      if (disposed || pausedRef.current || document.hidden) return;
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const speed = 3.6;
      travel += speed * dt;
      roll += 0.28 * dt;
      clock += dt;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.z -= speed * p.speedMul * dt;
        if (p.z < MIN_Z) {
          p.z += MAX_Z - MIN_Z;
        }
      }
      drawFrame();
      rafId = window.requestAnimationFrame(step);
    }

    scheduleRef.current = scheduleFrame;

    const ro = new ResizeObserver(() => resize());
    ro.observe(wrap);

    const mo = new MutationObserver(() => {
      palette = readPalette(theme, wrap);
      drawFrame();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        scheduleFrame();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    resize();
    scheduleFrame();

    return () => {
      disposed = true;
      scheduleRef.current = () => {};
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      ro.disconnect();
      mo.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [theme]);

  return (
    <section
      ref={wrapRef}
      className="auth-tunnel-wrap"
      data-theme="dark"
      aria-label="Ringkasan visual PromptGuard"
    >
      <canvas ref={canvasRef} className="auth-tunnel-canvas" aria-hidden="true" />

      <div className="auth-tunnel-overlay">
        <span className="auth-tunnel-eyebrow">KEAMANAN PROMPT UNTUK TIM ENGINEERING</span>
        <h2 className="auth-tunnel-title" translate="no">
          PROMPTGUARD WORKSPACE
        </h2>
        <p className="auth-tunnel-copy">
          Periksa data sensitif secara lokal di browser, tinjau temuan dengan cuplikan
          tersamarkan, dan salin versi aman tanpa mengirim teks ke server.
        </p>

        <div className="auth-preview-card" aria-hidden="true">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 650, opacity: 0.85 }}>
              Contoh hasil scan lokal
            </span>
            <StatusBadge status="needs_review" />
          </div>
          <div className="mono" translate="no" style={{ fontSize: 12.5, lineHeight: 1.5 }}>
            const apiKey = &quot;<span className="auth-preview-token">[API_KEY_DISAMARKAN]</span>&quot;;
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <SeverityBadge severity="critical" />
            <span className="auth-preview-chip" translate="no">
              sk-••••••123
            </span>
            <DemoBadge label="Data sintetis" />
          </div>
        </div>
      </div>

      <button
        type="button"
        className="auth-tunnel-toggle"
        onClick={() => setPaused((p) => !p)}
        aria-pressed={paused}
        aria-label={paused ? 'Putar animasi latar' : 'Jeda animasi latar'}
        title={paused ? 'Putar animasi latar' : 'Jeda animasi latar'}
      >
        {paused ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
        <span>{paused ? 'Putar' : 'Jeda'}</span>
      </button>
    </section>
  );
}
