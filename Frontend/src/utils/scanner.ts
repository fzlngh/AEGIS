import type {
  DetectionCategory,
  LocalScanFinding,
  LocalScanStatus,
  ScanResult,
  SeverityLevel,
} from '../types';

export const CATEGORY_META: Record<
  DetectionCategory,
  { label: string; shortLabel: string; placeholder: string }
> = {
  api_key: {
    label: 'API Key / Token',
    shortLabel: 'API Key',
    placeholder: '[API_KEY_DISAMARKAN]',
  },
  credentials: {
    label: 'Kredensial / Password',
    shortLabel: 'Password',
    placeholder: '[SECRET_DISAMARKAN]',
  },
  email: {
    label: 'Alamat Email',
    shortLabel: 'Email',
    placeholder: '[EMAIL_DISAMARKAN]',
  },
  phone: {
    label: 'Nomor Telepon',
    shortLabel: 'Telepon',
    placeholder: '[TELEPON_DISAMARKAN]',
  },
  internal_network: {
    label: 'IP / Endpoint Internal',
    shortLabel: 'IP Internal',
    placeholder: '[IP_INTERNAL_DISAMARKAN]',
  },
  identity_id: {
    label: 'Nomor Identitas (NIK/KTP)',
    shortLabel: 'NIK/KTP',
    placeholder: '[NIK_DISAMARKAN]',
  },
};

interface RuleSpec {
  category: DetectionCategory;
  ruleName: string;
  severity: SeverityLevel;
  status: LocalScanStatus;
  regex: RegExp;
  hasCapture?: boolean;
  recommendation: string;
  mask: (raw: string) => string;
}

const KNOWN_SECRET_PREFIXES = ['sk-', 'sk_', 'ghp_', 'xoxb-', 'AKIA', 'eyJ'];

function maskGenericSecret(raw: string): string {
  const clean = raw.trim();
  const matchedPrefix = KNOWN_SECRET_PREFIXES.find((p) => clean.startsWith(p));
  if (clean.length <= 12) return matchedPrefix ? `${matchedPrefix}••••••` : '••••••••';
  const prefix = matchedPrefix ?? clean.slice(0, Math.min(3, Math.floor(clean.length / 4)));
  const suffix = clean.slice(-3);
  return `${prefix}••••••${suffix}`;
}

function maskEmail(raw: string): string {
  const atIndex = raw.indexOf('@');
  if (atIndex <= 0) return '••••••';
  const local = raw.slice(0, atIndex);
  const domain = raw.slice(atIndex + 1);
  const head = local.length > 3 ? local.slice(0, 2) : '';
  const safeDomain = /\.internal(?:\.example)?$/i.test(domain)
    ? maskInternalEndpoint(domain)
    : domain;
  return `${head}••••@${safeDomain}`;
}

function maskPhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  const tail = digits.slice(-4);
  if (trimmed.startsWith('(+62)') || trimmed.startsWith('+62')) return `+62 ••••-${tail}`;
  if (trimmed.startsWith('+')) return `${trimmed.slice(0, 3)} ••••-${tail}`;
  if (trimmed.startsWith('62')) return `62 ••••-${tail}`;
  return `08••-••••-${tail}`;
}

function maskInternalEndpoint(raw: string): string {
  const clean = raw.trim();
  if (/^\d+\.\d+\.\d+\.\d+$/.test(clean)) {
    const parts = clean.split('.');
    return `${parts[0]}.${parts[1]}.•••.${parts[3]}`;
  }
  const internalMatch = clean.match(/^(.+?)(\.internal(?:\.example)?)$/i);
  if (internalMatch) {
    const host = internalMatch[1];
    const suffix = internalMatch[2];
    const firstLabel = host.split('.')[0];
    const head = firstLabel.length > 4 ? firstLabel.slice(0, 3) : '';
    return `${head}••••${suffix}`;
  }
  return maskGenericSecret(clean);
}

function maskNik(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  return `${digits.slice(0, 4)}••••••••${digits.slice(-4)}`;
}

// Deterministic local demo rules (never claims production-grade accuracy).
// Local rules MUST only emit status 'detected' | 'needs_review'.
const SCAN_RULES: RuleSpec[] = [
  {
    category: 'api_key',
    ruleName: 'PG-DEMO-KEY-01',
    severity: 'critical',
    status: 'needs_review',
    regex:
      /\b(?:sk-(?:demo-|proj-|live-|test-)?[A-Za-z0-9_-]{6,}|sk_(?:test|live)_[A-Za-z0-9_-]{6,}|ghp_[A-Za-z0-9_]{8,}|AKIA[0-9A-Z]{10,}|xoxb-[A-Za-z0-9_-]{8,}|token_demo_[A-Za-z0-9_-]{6,})\b/g,
    recommendation:
      'Hapus API key/token dari prompt. Gunakan placeholder dan rotasi bila ternyata nilai asli.',
    mask: maskGenericSecret,
  },
  {
    category: 'credentials',
    ruleName: 'PG-DEMO-CRED-01',
    severity: 'critical',
    status: 'needs_review',
    regex:
      /\b[a-z0-9_-]*(?:password|passwd|db_pass|client_secret|api_secret|secret_key|access_token|auth_token)["']?\s*[:=]\s*(?:"((?:\\.|[^"\\\r\n]){4,})"|'((?:\\.|[^'\\\r\n]){4,})'|([^\s"',;}{]{4,}))/gi,
    hasCapture: true,
    recommendation:
      'Samarkan nilai kredensial sebelum membagikan cuplikan konfigurasi atau kode.',
    mask: () => '••••••••••••',
  },
  {
    category: 'api_key',
    ruleName: 'PG-DEMO-JWT-01',
    severity: 'high',
    status: 'needs_review',
    regex: /\beyJ[A-Za-z0-9_-]{4,}\.eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{8,}\b/g,
    recommendation:
      'Jangan menempelkan JWT atau token sesi ke prompt AI karena dapat memuat klaim sensitif.',
    mask: maskGenericSecret,
  },
  {
    category: 'api_key',
    ruleName: 'PG-DEMO-BEARER-02',
    severity: 'high',
    status: 'needs_review',
    regex: /\bBearer\s+([A-Za-z0-9._~+/=-]{10,})(?![A-Za-z0-9._~+/=-])/gi,
    hasCapture: true,
    recommendation: 'Jangan menyertakan Authorization header atau bearer token ke layanan AI.',
    mask: maskGenericSecret,
  },
  {
    category: 'identity_id',
    ruleName: 'PG-DEMO-NIK-01',
    severity: 'high',
    status: 'needs_review',
    regex: /\b(?:NIK|KTP)\s*[:=#]?\s*(\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/gi,
    hasCapture: true,
    recommendation: 'Ganti nomor identitas dengan ID sintetis sebelum digunakan pada prompt.',
    mask: maskNik,
  },
  {
    category: 'email',
    ruleName: 'PG-DEMO-EMAIL-01',
    severity: 'medium',
    status: 'detected',
    regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    recommendation: 'Ganti alamat email nyata atau pelanggan dengan placeholder anonim.',
    mask: maskEmail,
  },
  {
    category: 'phone',
    ruleName: 'PG-DEMO-PHONE-01',
    severity: 'medium',
    status: 'detected',
    regex: /(?<![A-Za-z0-9])(?:\(\+62\)|\+62|62|0)[\s.-]?8[1-9][0-9][\s.-]?\d{3,4}[\s.-]?\d{3,5}\b/g,
    recommendation: 'Pertimbangkan menyamarkan nomor telepon bila tidak diperlukan untuk analisis.',
    mask: maskPhone,
  },
  {
    category: 'internal_network',
    ruleName: 'PG-DEMO-NET-01',
    severity: 'low',
    status: 'detected',
    regex:
      /\b(?:(?:10|192\.168|172\.(?:1[6-9]|2\d|3[0-1]))\.(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){1,2}(?:25[0-5]|2[0-4]\d|1?\d?\d)|(?:[a-z0-9-]+\.)*[a-z0-9-]+\.internal(?:\.example)?)\b/gi,
    recommendation:
      'Samarkan alamat IP privat atau hostname internal bila bukan bagian penting pertanyaan.',
    mask: maskInternalEndpoint,
  },
];

// Explicit RFC1918 pattern check helper: keeps octet count strictly 4 for IPv4 addresses.
const STRICT_IPV4_RE =
  /^(?:10\.(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){2}(?:25[0-5]|2[0-4]\d|1?\d?\d)|192\.168\.(?:25[0-5]|2[0-4]\d|1?\d?\d)\.(?:25[0-5]|2[0-4]\d|1?\d?\d)|172\.(?:1[6-9]|2\d|3[0-1])\.(?:25[0-5]|2[0-4]\d|1?\d?\d)\.(?:25[0-5]|2[0-4]\d|1?\d?\d))$/;

function isValidMatchForRule(rule: RuleSpec, captured: string): boolean {
  if (rule.ruleName === 'PG-DEMO-NET-01' && /^\d+(?:\.\d+)+$/.test(captured)) {
    return STRICT_IPV4_RE.test(captured);
  }
  return true;
}

function offsetToLineCol(text: string, index: number): { line: number; column: number } {
  const before = text.slice(0, index);
  const lines = before.split('\n');
  return {
    line: lines.length,
    column: lines[lines.length - 1].length + 1,
  };
}

function replaceRanges(
  text: string,
  replacements: Array<{ start: number; end: number; value: string }>,
): string {
  const sorted = [...replacements].sort((a, b) => b.start - a.start);
  let output = text;
  for (const r of sorted) {
    output = output.slice(0, r.start) + r.value + output.slice(r.end);
  }
  return output;
}

const SEVERITY_PRIORITY: Record<SeverityLevel, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

/**
 * Runs deterministic local pattern detection strictly in browser memory.
 * shortcut: regex-based synthetic rules must be swapped for a validated backend detector before production.
 */
export function runLocalPromptScan(input: string): ScanResult {
  const started = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const candidates: Array<LocalScanFinding & { priority: number }> = [];

  for (const rule of SCAN_RULES) {
    rule.regex.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = rule.regex.exec(input)) !== null) {
      const fullMatch = match[0];
      const captured = rule.hasCapture
        ? match.slice(1).find((group) => group !== undefined && group.length > 0)
        : fullMatch;
      if (!captured || !isValidMatchForRule(rule, captured)) continue;

      const offsetInMatch = rule.hasCapture ? fullMatch.lastIndexOf(captured) : 0;
      const start = match.index + Math.max(0, offsetInMatch);
      const end = start + captured.length;
      const { line, column } = offsetToLineCol(input, start);

      const meta = CATEGORY_META[rule.category];
      candidates.push({
        id: `LOC-${start}-${end}`,
        category: rule.category,
        label: meta.label,
        severity: rule.severity,
        status: rule.status,
        line,
        column,
        start,
        end,
        maskedSnippet: rule.mask(captured),
        placeholder: meta.placeholder,
        ruleName: rule.ruleName,
        recommendation: rule.recommendation,
        priority: SEVERITY_PRIORITY[rule.severity],
      });
    }
  }

  // Deterministic overlap deduplication: highest severity -> earliest start -> longest span.
  candidates.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    if (a.start !== b.start) return a.start - b.start;
    return b.end - b.start - (a.end - a.start);
  });

  const accepted: LocalScanFinding[] = [];
  for (const cand of candidates) {
    const overlaps = accepted.some((item) => cand.start < item.end && cand.end > item.start);
    if (!overlaps) {
      const { priority: _priority, ...finding } = cand;
      accepted.push(finding);
    }
  }

  accepted.sort((a, b) => a.start - b.start);
  const findings = accepted.map((item, idx) => ({
    ...item,
    id: `LOC-${String(idx + 1).padStart(2, '0')}`,
  }));

  const sanitizedPlaceholder = replaceRanges(
    input,
    findings.map((f) => ({ start: f.start, end: f.end, value: f.placeholder })),
  );
  const sanitizedPartial = replaceRanges(
    input,
    findings.map((f) => ({ start: f.start, end: f.end, value: f.maskedSnippet })),
  );

  const ended = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    findings,
    sanitizedPlaceholder,
    sanitizedPartial,
    scannedAt: new Date().toISOString(),
    charCount: input.length,
    lineCount: input.length === 0 ? 0 : input.split('\n').length,
    durationMs: Math.max(1, Math.round(ended - started)),
  };
}

export const SYNTHETIC_SAMPLES: Array<{
  id: string;
  title: string;
  subtitle: string;
  text: string;
}> = [
  {
    id: 'api-email',
    title: 'API key & email',
    subtitle: 'Contoh konfigurasi dengan token sintetis',
    text: `Tolong bantu debug kegagalan request API staging berikut:
const apiKey = "sk-demo-EXAMPLE123";
const header = "Authorization: Bearer token_demo_8842XYZ9AB";
Hubungi tim di budi.contoh@acme.example jika error berlanjut.
Host internal: api-staging.internal.example (10.24.18.42)`,
  },
  {
    id: 'incident-log',
    title: 'Log & telepon',
    subtitle: 'Catatan dukungan dengan PII sintetis',
    text: `Ringkas tiket pelanggan berikut tanpa mengubah fakta:
Nama: Rina Contoh (NIK: 3174000000001234)
Telepon: +62 812-0000-1234
Email: rina.contoh@pelanggan.example
Koneksi DB gagal menggunakan db_pass=demoPass!992 ke 192.168.10.25`,
  },
  {
    id: 'safe-prompt',
    title: 'Prompt aman',
    subtitle: 'Tidak mengandung pola data sensitif',
    text: `Jelaskan perbedaan antara index B-tree dan Hash index di PostgreSQL.
Berikan contoh kasus penggunaan singkat untuk aplikasi analytics dengan 50 juta baris data.`,
  },
];
