import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Eraser,
  ScanSearch,
  ShieldAlert,
  ShieldCheck,
  TerminalSquare,
} from 'lucide-react';
import type {
  DetectionCategory,
  LocalScanFinding,
  MaskMode,
  PolicyRule,
  ScanResult,
  SeverityLevel,
  ToastMessage,
} from '../types';
import { SYNTHETIC_SAMPLES, runLocalPromptScan } from '../utils/scanner';
import { SeverityBadge, StatusBadge } from '../components/Badges';

const numberFmt = new Intl.NumberFormat('id-ID');

type SanitizedSegment =
  | { kind: 'text'; key: string; value: string }
  | { kind: 'mark'; key: string; value: string; label: string; severity: SeverityLevel };

function buildSanitizedSegments(
  source: string,
  findings: LocalScanFinding[],
  maskMode: MaskMode,
): SanitizedSegment[] {
  const segments: SanitizedSegment[] = [];
  let cursor = 0;

  for (const finding of findings) {
    if (finding.start > cursor) {
      segments.push({
        kind: 'text',
        key: `txt-${cursor}`,
        value: source.slice(cursor, finding.start),
      });
    }
    segments.push({
      kind: 'mark',
      key: `mark-${finding.id}`,
      value: maskMode === 'placeholder' ? finding.placeholder : finding.maskedSnippet,
      label: `${finding.label} (${finding.ruleName})`,
      severity: finding.severity,
    });
    cursor = finding.end;
  }

  if (cursor < source.length) {
    segments.push({
      kind: 'text',
      key: `txt-${cursor}`,
      value: source.slice(cursor),
    });
  }

  return segments;
}

const SEVERITY_SUMMARY_ORDER: Array<{
  key: SeverityLevel;
  label: string;
  badgeClass: string;
}> = [
  { key: 'critical', label: 'Critical', badgeClass: 'badge-critical' },
  { key: 'high', label: 'High', badgeClass: 'badge-danger' },
  { key: 'medium', label: 'Medium', badgeClass: 'badge-warning' },
  { key: 'low', label: 'Low', badgeClass: 'badge-neutral' },
];

function getPolicyLabel(policy: PolicyRule | undefined): string {
  if (!policy || !policy.enabled) return 'Nonaktif';
  if (policy.action === 'block') return 'Block';
  if (policy.action === 'warn') return 'Warn';
  return 'Allow';
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted clipboard contexts.
    }
  }
  let el: HTMLTextAreaElement | null = null;
  try {
    el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', 'true');
    el.setAttribute('aria-hidden', 'true');
    el.tabIndex = -1;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    el?.remove();
  }
}

export function ScannerPage({
  defaultMaskMode,
  policies,
  onNotify,
  onRecordScanMeta,
}: {
  defaultMaskMode: MaskMode;
  policies: PolicyRule[];
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
  onRecordScanMeta: (findingCount: number) => void;
}) {
  // Prompt text lives strictly in React state — never persisted or logged.
  const [promptText, setPromptText] = useState('');
  const [lastScannedText, setLastScannedText] = useState<string | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [maskMode, setMaskMode] = useState<MaskMode>(defaultMaskMode);
  const [copied, setCopied] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMaskMode(defaultMaskMode);
  }, [defaultMaskMode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
    };
  }, []);

  const policyMap = useMemo(() => {
    const map = new Map<DetectionCategory, PolicyRule>();
    for (const rule of policies) {
      map.set(rule.category, rule);
    }
    return map;
  }, [policies]);

  const charCount = promptText.length;
  const lineCount = promptText.length === 0 ? 0 : promptText.split('\n').length;
  const isOutdated = result !== null && lastScannedText !== null && promptText !== lastScannedText;

  const sanitizedOutput = result
    ? maskMode === 'placeholder'
      ? result.sanitizedPlaceholder
      : result.sanitizedPartial
    : '';

  const previewSegments = useMemo(() => {
    if (!result || lastScannedText === null) return [];
    return buildSanitizedSegments(lastScannedText, result.findings, maskMode);
  }, [lastScannedText, result, maskMode]);

  const severityCounts = useMemo(() => {
    const counts: Record<SeverityLevel, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
    };
    if (!result) return counts;
    for (const f of result.findings) {
      counts[f.severity] += 1;
    }
    return counts;
  }, [result]);

  function clearPendingScan() {
    if (scanTimerRef.current !== null) {
      window.clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }
  }

  function handleScan() {
    if (!promptText.trim()) {
      clearPendingScan();
      setScanning(false);
      setInputError('Tempelkan teks prompt terlebih dahulu sebelum menjalankan scan lokal.');
      setResult(null);
      setLastScannedText(null);
      textareaRef.current?.focus();
      onNotify({
        variant: 'warning',
        title: 'Prompt masih kosong',
        description: 'Isi teks atau muat salah satu contoh prompt sintetis.',
      });
      return;
    }

    const textSnapshot = promptText;
    clearPendingScan();
    setInputError(null);
    setScanning(true);
    setCopied(false);

    scanTimerRef.current = window.setTimeout(() => {
      scanTimerRef.current = null;
      const scan = runLocalPromptScan(textSnapshot);
      setResult(scan);
      setLastScannedText(textSnapshot);
      setScanning(false);
      onRecordScanMeta(scan.findings.length);

      if (scan.findings.length === 0) {
        onNotify({
          variant: 'success',
          title: 'Scan lokal selesai — tidak ada pola terdeteksi',
          description: 'Ingat: aturan demo tetap bisa melewatkan data sensitif tertentu.',
        });
      } else {
        onNotify({
          variant: 'info',
          title: `Scan lokal selesai — ${numberFmt.format(scan.findings.length)} temuan`,
          description: 'Semua cuplikan telah disamarkan dan siap ditinjau.',
        });
      }
    }, 180);
  }

  function handleLoadSample(text: string, title: string) {
    clearPendingScan();
    setScanning(false);
    setPromptText(text);
    setLastScannedText(null);
    setInputError(null);
    setResult(null);
    setCopied(false);
    onNotify({
      variant: 'info',
      title: `Contoh "${title}" dimuat`,
      description: 'Menggunakan nilai sintetis palsu. Tekan Scan prompt untuk memeriksa.',
    });
  }

  function handleClear() {
    clearPendingScan();
    setScanning(false);
    setPromptText('');
    setLastScannedText(null);
    setInputError(null);
    setResult(null);
    setCopied(false);
    textareaRef.current?.focus();
  }

  async function handleCopy() {
    if (!sanitizedOutput || isOutdated) return;
    const ok = await copyText(sanitizedOutput);
    if (ok) {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      setCopied(true);
      onNotify({
        variant: 'success',
        title: 'Prompt tersamarkan berhasil disalin',
        description: 'Tidak ada data yang dikirim ke layanan AI.',
      });
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopied(false);
      }, 2000);
    } else {
      onNotify({
        variant: 'error',
        title: 'Gagal menyalin otomatis',
        description: 'Salin manual dari kotak preview sanitized prompt.',
      });
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Prompt Scanner</h1>
          <p className="page-subtitle">
            Tempelkan prompt untuk memeriksa pola data sensitif secara lokal, lalu salin versi
            yang sudah disamarkan.
          </p>
        </div>
      </div>

      <div className="notice notice-warning" role="note">
        <ShieldAlert size={18} aria-hidden="true" />
        <div className="notice-body">
          <strong>Demo lokal — teks tidak dikirim ke AI. Hasil ini bukan deteksi produksi.</strong>
          <span className="notice-muted">
            Pemeriksaan memakai aturan regex sederhana di browser sehingga dapat melewatkan atau
            salah mengidentifikasi data. Isi prompt tidak disimpan setelah Anda meninggalkan halaman.
          </span>
        </div>
      </div>

      <div className="scanner-grid">
        <section className="card" aria-label="Editor prompt">
          <div className="card-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <div className="kpi-icon-tile" aria-hidden="true">
                <TerminalSquare size={20} aria-hidden="true" />
              </div>
              <div style={{ minWidth: 0 }}>
                <h2 className="card-title">Input prompt</h2>
                <p className="card-desc">Gunakan data sintetis untuk menguji deteksi lokal.</p>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginBottom: 6 }}>
              Muat contoh prompt sintetis:
            </div>
            <div className="sample-pills">
              {SYNTHETIC_SAMPLES.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  className="sample-pill"
                  onClick={() => handleLoadSample(sample.text, sample.title)}
                  title={sample.subtitle}
                >
                  {sample.title}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="prompt-editor">Teks prompt untuk dipindai secara lokal</label>
            <textarea
              ref={textareaRef}
              id="prompt-editor"
              name="prompt"
              className={`textarea prompt-editor${inputError ? ' invalid' : ''}`}
              autoComplete="off"
              placeholder={
                'Tempelkan prompt di sini (misalnya konfigurasi, log, atau pesan)…\nJangan tempelkan credential produksi asli.'
              }
              value={promptText}
              onChange={(e) => {
                setPromptText(e.target.value);
                if (inputError) setInputError(null);
              }}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault();
                  handleScan();
                }
              }}
              aria-invalid={Boolean(inputError)}
              aria-describedby={inputError ? 'scanner-err' : 'scanner-meta'}
              spellCheck={false}
            />
            {inputError ? (
              <span id="scanner-err" className="field-error" role="alert">
                <AlertCircle size={13} aria-hidden="true" />
                {inputError}
              </span>
            ) : null}
          </div>

          <div id="scanner-meta" className="editor-meta-bar" style={{ marginTop: 10 }}>
            <span className="mono tabular">
              {numberFmt.format(charCount)} karakter · {numberFmt.format(lineCount)} baris
            </span>
            <span>Pintasan: Ctrl+Enter / ⌘+Enter untuk scan</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginTop: 14,
              flexWrap: 'wrap',
            }}
          >
            <button
              type="button"
              className="btn"
              onClick={handleClear}
              disabled={promptText.length === 0 && !result}
            >
              <Eraser size={15} aria-hidden="true" />
              Clear
            </button>

            <button type="button" className="btn btn-primary" onClick={handleScan} disabled={scanning}>
              <ScanSearch size={16} aria-hidden="true" />
              {scanning ? 'Memindai lokal…' : 'Scan prompt'}
            </button>
          </div>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          {isOutdated ? (
            <div className="notice notice-warning" role="status" aria-live="polite">
              <AlertTriangle size={16} aria-hidden="true" />
              <div className="notice-body">
                Teks berubah — jalankan <strong>Scan prompt</strong> ulang agar hasil &amp; preview
                akurat.
              </div>
            </div>
          ) : null}

          <section className="card" aria-label="Hasil deteksi lokal" aria-live="polite">
            <div className="card-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
                <div className="kpi-icon-tile" aria-hidden="true">
                  <ShieldAlert size={20} aria-hidden="true" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h2 className="card-title">Hasil deteksi</h2>
                  <p className="card-desc">
                    Status lokal hanya menggunakan{' '}
                    <strong style={{ color: 'var(--text)' }} translate="no">
                      Detected
                    </strong>{' '}
                    atau{' '}
                    <strong style={{ color: 'var(--text)' }} translate="no">
                      Needs review
                    </strong>{' '}
                    — tidak pernah menghasilkan{' '}
                    <span className="mono" translate="no">
                      Confirmed leak
                    </span>
                    .
                  </p>
                </div>
              </div>
              {result ? (
                <span className="badge badge-neutral tabular">
                  {numberFmt.format(result.findings.length)} temuan ·{' '}
                  {numberFmt.format(result.durationMs)} ms
                </span>
              ) : null}
            </div>

            {scanning ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>Memindai lokal…</p>
                <div className="skeleton" style={{ height: 74 }} />
                <div className="skeleton" style={{ height: 74 }} />
              </div>
            ) : !result ? (
              <div className="state-box" style={{ padding: '28px 16px' }}>
                <div className="state-icon">
                  <ScanSearch size={20} aria-hidden="true" />
                </div>
                <h3>Siap memindai secara lokal</h3>
                <p>
                  Tempelkan prompt atau pilih contoh sintetis di samping, lalu tekan{' '}
                  <strong>Scan prompt</strong>.
                </p>
              </div>
            ) : result.findings.length === 0 ? (
              <div className="state-box" style={{ padding: '28px 16px' }}>
                <div className="state-icon" style={{ color: 'var(--success)' }}>
                  <ShieldCheck size={20} aria-hidden="true" />
                </div>
                <h3>Tidak ada pola sensitif demo terdeteksi</h3>
                <p>
                  Pemeriksaan aturan lokal tidak menemukan pola API key, password, email, telepon,
                  IP internal, atau NIK. Tetap tinjau manual sebelum mengirim prompt.
                </p>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                    marginBottom: 12,
                  }}
                  aria-label="Ringkasan severity temuan"
                >
                  {SEVERITY_SUMMARY_ORDER.filter((item) => severityCounts[item.key] > 0).map(
                    (item) => (
                      <span
                        key={item.key}
                        className={`badge ${item.badgeClass} tabular`}
                      >
                        <span translate="no">{item.label}</span>:{' '}
                        {numberFmt.format(severityCounts[item.key])}
                      </span>
                    ),
                  )}
                </div>
                <div className="finding-list">
                {result.findings.map((f) => {
                  const policy = policyMap.get(f.category);
                  const policyLabel = getPolicyLabel(policy);
                  return (
                    <article key={f.id} className="finding-card">
                      <div className="finding-head">
                        <div className="finding-title">{f.label}</div>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <SeverityBadge severity={f.severity} />
                          <StatusBadge status={f.status} />
                        </div>
                      </div>
                      <div className="finding-meta">
                        <span className="snippet-chip" translate="no">
                          {f.maskedSnippet}
                        </span>
                        <span className="mono tabular">
                          Baris {numberFmt.format(f.line)}, Kol {numberFmt.format(f.column)}
                        </span>
                        <span className="mono" style={{ color: 'var(--text-subtle)' }} translate="no">
                          {f.ruleName}
                        </span>
                      </div>
                      <div className="finding-meta">
                        <span
                          className="badge badge-neutral"
                          title="Simulasi kebijakan lokal berdasarkan halaman Policies; tidak menegakkan pemblokiran eksternal."
                        >
                          Simulasi kebijakan:{' '}
                          <span translate="no">{policyLabel}</span>
                        </span>
                      </div>
                      <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                        {f.recommendation}
                      </p>
                    </article>
                  );
                })}
                </div>
              </>
            )}
          </section>

          <section className="card" aria-label="Preview prompt yang disamarkan">
            <div className="card-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <div className="kpi-icon-tile" aria-hidden="true">
                  <ShieldCheck size={20} aria-hidden="true" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>Preview sanitized prompt</span>
                    {isOutdated ? (
                      <span className="badge badge-warning">Usang</span>
                    ) : null}
                  </h2>
                  <p className="card-desc">
                    Versi teks dengan seluruh temuan telah diganti atau disamarkan.
                  </p>
                </div>
              </div>

              <div className="segmented" role="group" aria-label="Format penyamaran">
                <button
                  type="button"
                  className={`seg-btn${maskMode === 'placeholder' ? ' active' : ''}`}
                  aria-pressed={maskMode === 'placeholder'}
                  onClick={() => setMaskMode('placeholder')}
                >
                  Placeholder
                </button>
                <button
                  type="button"
                  className={`seg-btn${maskMode === 'partial' ? ' active' : ''}`}
                  aria-pressed={maskMode === 'partial'}
                  onClick={() => setMaskMode('partial')}
                >
                  Mask parsial
                </button>
              </div>
            </div>

            {result ? (
              <>
                <pre
                  className="sanitized-pre"
                  style={isOutdated ? { opacity: 0.72 } : undefined}
                >
                  {previewSegments.map((seg) =>
                    seg.kind === 'mark' ? (
                      <mark
                        key={seg.key}
                        className={`mark-highlight mark-${seg.severity}`}
                        translate="no"
                        title={seg.label}
                      >
                        {seg.value}
                      </mark>
                    ) : (
                      seg.value
                    ),
                  )}
                </pre>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    marginTop: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  <span style={{ fontSize: 12, color: 'var(--text-subtle)' }}>
                    {isOutdated ? (
                      'Scan ulang dulu agar versi yang disalin mutakhir.'
                    ) : result.findings.length > 0 ? (
                      <>
                        <CheckCircle2
                          size={13}
                          aria-hidden="true"
                          style={{ verticalAlign: -2, marginRight: 4, color: 'var(--success)' }}
                        />
                        {numberFmt.format(result.findings.length)} nilai sensitif disamarkan
                      </>
                    ) : (
                      'Teks tidak berubah karena tidak ada pola terdeteksi'
                    )}
                  </span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleCopy}
                    disabled={isOutdated}
                  >
                    {copied ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <ClipboardCopy size={15} aria-hidden="true" />
                    )}
                    {copied ? 'Tersalin' : 'Copy sanitized prompt'}
                  </button>
                </div>
              </>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--text-subtle)' }}>
                Preview prompt yang sudah disamarkan akan muncul di sini setelah Anda menjalankan
                pemindaian lokal.
              </p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
