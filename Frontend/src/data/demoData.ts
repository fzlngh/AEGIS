import type {
  ActivityEvent,
  DailyBucket,
  DetectionCategory,
  DetectionRecord,
  DetectionStatus,
  IntegrationItem,
  PolicyRule,
  SeverityLevel,
  TimeRange,
  WorkspaceOption,
} from '../types';

export const WORKSPACES: WorkspaceOption[] = [
  {
    id: 'ws-all',
    name: 'Semua Workspace',
    environment: 'Demo Sandbox',
  },
  {
    id: 'ws-eng',
    name: 'Engineering Core',
    environment: 'Demo Sandbox',
  },
  {
    id: 'ws-sec',
    name: 'Security Review',
    environment: 'Demo Sandbox',
  },
];

export const STATUS_META: Record<
  DetectionStatus,
  { label: string; description: string; tone: 'info' | 'danger' | 'warning' | 'critical' }
> = {
  detected: {
    label: 'Detected',
    description: 'Pola data sensitif terdeteksi oleh aturan scanner.',
    tone: 'info',
  },
  blocked: {
    label: 'Blocked',
    description: 'Simulasi kebijakan menahan prompt sebelum diteruskan.',
    tone: 'danger',
  },
  needs_review: {
    label: 'Needs review',
    description: 'Memerlukan tinjauan manual oleh engineer atau tim security.',
    tone: 'warning',
  },
  confirmed_leak: {
    label: 'Confirmed leak',
    description:
      'Hanya dipakai bila insiden terverifikasi sistem nyata. Tidak pernah dihasilkan scan lokal.',
    tone: 'critical',
  },
};

export const SEVERITY_META: Record<SeverityLevel, { label: string; order: number }> = {
  critical: { label: 'Critical', order: 4 },
  high: { label: 'High', order: 3 },
  medium: { label: 'Medium', order: 2 },
  low: { label: 'Low', order: 1 },
};

const NUMBER_FMT = new Intl.NumberFormat('id-ID');

const SHORT_DATE_FMT = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const HOUR_FMT = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
});

const WEEKDAY_FMT = new Intl.DateTimeFormat('id-ID', {
  weekday: 'short',
});

// Fixed reference anchor per session so demo timestamps remain stable & consistent across views.
const ANCHOR_MS = Date.now();

function isoHoursAgo(hours: number): string {
  return new Date(ANCHOR_MS - hours * 3_600_000).toISOString();
}

const RAW_DETECTIONS: Array<Omit<DetectionRecord, 'timestamp'>> = [
  {
    id: 'DET-2401',
    hoursAgo: 1.5,
    category: 'api_key',
    severity: 'critical',
    status: 'blocked',
    maskedSnippet: 'sk-••••••123',
    sourceApp: 'Prompt Scanner',
    destination: 'Assistant Demo (tidak terkirim)',
    lineRef: 'Baris 2',
    ruleName: 'PG-DEMO-KEY-01',
    actor: 'andi.pratama@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Hapus API key sintetis dari prompt dan gunakan variabel lingkungan.',
  },
  {
    id: 'DET-2402',
    hoursAgo: 3.2,
    category: 'email',
    severity: 'medium',
    status: 'detected',
    maskedSnippet: 'bu••••@acme.example',
    sourceApp: 'Prompt Scanner',
    destination: 'Draft Analisis Tiket',
    lineRef: 'Baris 4',
    ruleName: 'PG-DEMO-EMAIL-01',
    actor: 'sari.wijaya@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Samarkan alamat email pelanggan dengan placeholder anonim.',
  },
  {
    id: 'DET-2403',
    hoursAgo: 6.8,
    category: 'credentials',
    severity: 'critical',
    status: 'needs_review',
    maskedSnippet: '••••••••••••',
    sourceApp: 'Prompt Scanner',
    destination: 'Draft Debug Config',
    lineRef: 'Baris 5',
    ruleName: 'PG-DEMO-CRED-01',
    actor: 'dina.k@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Tinjau konfigurasi database sebelum dibagikan ke tool AI.',
  },
  {
    id: 'DET-2404',
    hoursAgo: 11.4,
    category: 'phone',
    severity: 'medium',
    status: 'detected',
    maskedSnippet: '+62 ••••-1234',
    sourceApp: 'Prompt Scanner',
    destination: 'Ringkasan Support',
    lineRef: 'Baris 3',
    ruleName: 'PG-DEMO-PHONE-01',
    actor: 'bima.s@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Ganti nomor telepon dengan `[TELEPON_DISAMARKAN]`.',
  },
  {
    id: 'DET-2405',
    hoursAgo: 18.0,
    category: 'internal_network',
    severity: 'low',
    status: 'detected',
    maskedSnippet: '10.24.•••.42',
    sourceApp: 'Prompt Scanner',
    destination: 'Review Arsitektur',
    lineRef: 'Baris 6',
    ruleName: 'PG-DEMO-NET-01',
    actor: 'andi.pratama@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Pastikan IP privat tidak relevan sebelum menyalin prompt.',
  },
  {
    id: 'DET-2406',
    hoursAgo: 21.5,
    category: 'api_key',
    severity: 'high',
    status: 'needs_review',
    maskedSnippet: 'tok••••••9AB',
    sourceApp: 'Prompt Scanner',
    destination: 'Draft Integrasi API',
    lineRef: 'Baris 3',
    ruleName: 'PG-DEMO-BEARER-02',
    actor: 'dina.k@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Hapus bearer token dari contoh header Authorization.',
  },
  // 24h–7d
  {
    id: 'DET-2394',
    hoursAgo: 32,
    category: 'identity_id',
    severity: 'high',
    status: 'blocked',
    maskedSnippet: '3174••••••••1234',
    sourceApp: 'Prompt Scanner',
    destination: 'Form Verifikasi (demo)',
    lineRef: 'Baris 2',
    ruleName: 'PG-DEMO-NIK-01',
    actor: 'sari.wijaya@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Gunakan ID sintetis untuk kebutuhan pengujian atau prompt.',
  },
  {
    id: 'DET-2391',
    hoursAgo: 49,
    category: 'email',
    severity: 'medium',
    status: 'detected',
    maskedSnippet: 'ri••••@pelanggan.example',
    sourceApp: 'Prompt Scanner',
    destination: 'Draft Email Follow-up',
    lineRef: 'Baris 1',
    ruleName: 'PG-DEMO-EMAIL-01',
    actor: 'bima.s@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Hapus email pribadi sebelum meminta AI merapikan pesan.',
  },
  {
    id: 'DET-2388',
    hoursAgo: 74,
    category: 'api_key',
    severity: 'critical',
    status: 'blocked',
    maskedSnippet: 'ghp_••••••7K2',
    sourceApp: 'Prompt Scanner',
    destination: 'Review Script CI',
    lineRef: 'Baris 8',
    ruleName: 'PG-DEMO-KEY-01',
    actor: 'andi.pratama@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Simpan token repositori di secret manager, bukan di prompt.',
  },
  {
    id: 'DET-2385',
    hoursAgo: 96,
    category: 'phone',
    severity: 'medium',
    status: 'needs_review',
    maskedSnippet: '08••-••••-7789',
    sourceApp: 'Prompt Scanner',
    destination: 'Transkrip Call Demo',
    lineRef: 'Baris 7',
    ruleName: 'PG-DEMO-PHONE-01',
    actor: 'sari.wijaya@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Cek ulang apakah nomor telepon masih perlu ditampilkan.',
  },
  {
    id: 'DET-2382',
    hoursAgo: 120,
    category: 'credentials',
    severity: 'critical',
    status: 'blocked',
    maskedSnippet: '••••••••••••',
    sourceApp: 'Prompt Scanner',
    destination: 'Debug Docker Compose',
    lineRef: 'Baris 11',
    ruleName: 'PG-DEMO-CRED-01',
    actor: 'dina.k@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Gunakan placeholder pada file contoh env.',
  },
  {
    id: 'DET-2379',
    hoursAgo: 148,
    category: 'internal_network',
    severity: 'low',
    status: 'detected',
    maskedSnippet: '192.168.•••.25',
    sourceApp: 'Prompt Scanner',
    destination: 'Analisis Log Server',
    lineRef: 'Baris 4',
    ruleName: 'PG-DEMO-NET-01',
    actor: 'bima.s@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Samarkan alamat jaringan internal bila tidak esensial.',
  },
  // 7d–30d
  {
    id: 'DET-2367',
    hoursAgo: 210,
    category: 'api_key',
    severity: 'critical',
    status: 'blocked',
    maskedSnippet: 'AKIA••••••9Q1',
    sourceApp: 'Prompt Scanner',
    destination: 'Review IaC Terraform',
    lineRef: 'Baris 14',
    ruleName: 'PG-DEMO-KEY-01',
    actor: 'andi.pratama@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Jangan tempelkan access key pada prompt review infrastruktur.',
  },
  {
    id: 'DET-2361',
    hoursAgo: 280,
    category: 'email',
    severity: 'medium',
    status: 'detected',
    maskedSnippet: 'hr••••@acme.example',
    sourceApp: 'Prompt Scanner',
    destination: 'Draft Ringkasan Internal',
    lineRef: 'Baris 2',
    ruleName: 'PG-DEMO-EMAIL-01',
    actor: 'sari.wijaya@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Gunakan `[EMAIL_DISAMARKAN]` saat merangkum daftar kontak.',
  },
  {
    id: 'DET-2355',
    hoursAgo: 350,
    category: 'phone',
    severity: 'medium',
    status: 'detected',
    maskedSnippet: '+62 ••••-5521',
    sourceApp: 'Prompt Scanner',
    destination: 'Ekspor CSV Demo',
    lineRef: 'Baris 9',
    ruleName: 'PG-DEMO-PHONE-01',
    actor: 'bima.s@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Anonimkan kolom nomor telepon sebelum analisis teks.',
  },
  {
    id: 'DET-2349',
    hoursAgo: 420,
    category: 'identity_id',
    severity: 'high',
    status: 'needs_review',
    maskedSnippet: '3273••••••••8821',
    sourceApp: 'Prompt Scanner',
    destination: 'Uji Validasi KYC Demo',
    lineRef: 'Baris 3',
    ruleName: 'PG-DEMO-NIK-01',
    actor: 'dina.k@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Pastikan hanya memakai angka sintetis pada skenario uji.',
  },
  {
    id: 'DET-2341',
    hoursAgo: 510,
    category: 'credentials',
    severity: 'critical',
    status: 'blocked',
    maskedSnippet: '••••••••••••',
    sourceApp: 'Prompt Scanner',
    destination: 'Debug Auth Middleware',
    lineRef: 'Baris 19',
    ruleName: 'PG-DEMO-CRED-01',
    actor: 'andi.pratama@acme.example',
    workspaceId: 'ws-eng',
    recommendation: 'Ganti client_secret dengan token dummy sebelum analisis.',
  },
  {
    id: 'DET-2332',
    hoursAgo: 615,
    category: 'email',
    severity: 'medium',
    status: 'needs_review',
    maskedSnippet: 'fi••••@vendor.example',
    sourceApp: 'Prompt Scanner',
    destination: 'Review Kontrak Draft',
    lineRef: 'Baris 6',
    ruleName: 'PG-DEMO-EMAIL-01',
    actor: 'sari.wijaya@acme.example',
    workspaceId: 'ws-sec',
    recommendation: 'Verifikasi apakah kontak vendor boleh dibagikan ke layanan luar.',
  },
];

export const DEMO_DETECTIONS: DetectionRecord[] = RAW_DETECTIONS.map((d) => ({
  ...d,
  timestamp: isoHoursAgo(d.hoursAgo),
}));

export const TIME_RANGE_HOURS: Record<TimeRange, number> = {
  '24h': 24,
  '7d': 24 * 7,
  '30d': 24 * 30,
};

export const TIME_RANGE_LABELS: Record<TimeRange, string> = {
  '24h': '24 jam',
  '7d': '7 hari',
  '30d': '30 hari',
};

// Base scan counts per concrete workspace (oldest -> newest bucket).
// `ws-all` is always derived as the element-wise sum of `ws-eng` + `ws-sec`.
const WORKSPACE_SCAN_SERIES: Record<'ws-eng' | 'ws-sec', Record<TimeRange, number[]>> = {
  'ws-eng': {
    '24h': [3, 4, 5, 6, 5, 4], // sum = 27
    '7d': [16, 19, 18, 23, 21, 14, 27], // sum = 138 (latest day matches 24h)
    '30d': [126, 138, 132, 148], // sum = 544
  },
  'ws-sec': {
    '24h': [2, 2, 2, 3, 4, 2], // sum = 15
    '7d': [9, 11, 10, 13, 12, 10, 15], // sum = 80 (latest day matches 24h)
    '30d': [74, 82, 78, 86], // sum = 320
  },
};

function getBucketCount(range: TimeRange): number {
  if (range === '24h') return 6;
  if (range === '7d') return 7;
  return 4;
}

function getBucketLabels(range: TimeRange): string[] {
  if (range === '24h') {
    const roundedNow = new Date(ANCHOR_MS);
    roundedNow.setMinutes(0, 0, 0);
    return Array.from({ length: 6 }, (_, idx) => {
      const offsetHours = (5 - idx) * 4;
      return HOUR_FMT.format(new Date(roundedNow.getTime() - offsetHours * 3_600_000));
    });
  }
  if (range === '7d') {
    return Array.from({ length: 7 }, (_, idx) => {
      const offsetDays = 6 - idx;
      return WEEKDAY_FMT.format(new Date(ANCHOR_MS - offsetDays * 24 * 3_600_000));
    });
  }
  return ['M1', 'M2', 'M3', 'M4'];
}

function getBucketIndex(hoursAgo: number, range: TimeRange): number {
  const limit = TIME_RANGE_HOURS[range];
  const count = getBucketCount(range);
  const bucketWidth = limit / count;
  const clamped = Math.min(Math.max(hoursAgo, 0), limit);
  const fromNewest = clamped === 0 ? 0 : Math.ceil(clamped / bucketWidth) - 1;
  return Math.min(count - 1, Math.max(0, count - 1 - fromNewest));
}

function getBaseScanSeries(workspaceId: string, range: TimeRange): number[] {
  if (workspaceId === 'ws-eng' || workspaceId === 'ws-sec') {
    return WORKSPACE_SCAN_SERIES[workspaceId][range];
  }
  const eng = WORKSPACE_SCAN_SERIES['ws-eng'][range];
  const sec = WORKSPACE_SCAN_SERIES['ws-sec'][range];
  return eng.map((val, idx) => val + sec[idx]);
}

/**
 * Computes workspace- and range-consistent trend buckets directly from the active detections list.
 * Guarantees:
 * - sum(buckets.detections) === rangedDetections.length
 * - sum(buckets.scans) === scannedTotal AND scans >= detections in every bucket
 */
export function getTrendBucketsForWorkspace(
  workspaceId: string,
  range: TimeRange,
  rangedDetections: DetectionRecord[],
): DailyBucket[] {
  const count = getBucketCount(range);
  const labels = getBucketLabels(range);
  const baseScans = getBaseScanSeries(workspaceId, range);
  const detCounts = new Array<number>(count).fill(0);

  for (const d of rangedDetections) {
    const idx = getBucketIndex(d.hoursAgo, range);
    detCounts[idx] += 1;
  }

  return labels.map((label, idx) => {
    const detections = detCounts[idx];
    const scans = Math.max(baseScans[idx] ?? 0, detections);
    return { label, scans, detections };
  });
}

export function getScannedTotalForWorkspace(
  workspaceId: string,
  range: TimeRange,
  rangedDetections?: DetectionRecord[],
): number {
  const detections =
    rangedDetections ??
    DEMO_DETECTIONS.filter(
      (d) =>
        (workspaceId === 'ws-all' || d.workspaceId === workspaceId) &&
        d.hoursAgo <= TIME_RANGE_HOURS[range],
    );
  return getTrendBucketsForWorkspace(workspaceId, range, detections).reduce(
    (sum, b) => sum + b.scans,
    0,
  );
}

// Consistent aggregate exports derived from `ws-all` so legacy imports stay synchronized.
export const TREND_BUCKETS: Record<TimeRange, DailyBucket[]> = {
  '24h': getTrendBucketsForWorkspace(
    'ws-all',
    '24h',
    DEMO_DETECTIONS.filter((d) => d.hoursAgo <= TIME_RANGE_HOURS['24h']),
  ),
  '7d': getTrendBucketsForWorkspace(
    'ws-all',
    '7d',
    DEMO_DETECTIONS.filter((d) => d.hoursAgo <= TIME_RANGE_HOURS['7d']),
  ),
  '30d': getTrendBucketsForWorkspace(
    'ws-all',
    '30d',
    DEMO_DETECTIONS.filter((d) => d.hoursAgo <= TIME_RANGE_HOURS['30d']),
  ),
};

export const SCANNED_TOTALS: Record<TimeRange, number> = {
  '24h': TREND_BUCKETS['24h'].reduce((sum, b) => sum + b.scans, 0),
  '7d': TREND_BUCKETS['7d'].reduce((sum, b) => sum + b.scans, 0),
  '30d': TREND_BUCKETS['30d'].reduce((sum, b) => sum + b.scans, 0),
};

export const DEFAULT_POLICIES: PolicyRule[] = [
  {
    category: 'api_key',
    label: 'API Key / Token',
    description: 'Mendeteksi pola token sintetis seperti sk-demo-*, ghp_*, AKIA*, dan Bearer token.',
    defaultSeverity: 'critical',
    action: 'block',
    enabled: true,
    exampleMasked: 'sk-••••••123',
  },
  {
    category: 'credentials',
    label: 'Kredensial / Password',
    description: 'Mendeteksi pasangan password, secret_key, atau db_pass pada teks/konfigurasi.',
    defaultSeverity: 'critical',
    action: 'block',
    enabled: true,
    exampleMasked: '••••••••••••',
  },
  {
    category: 'identity_id',
    label: 'Nomor Identitas (NIK/KTP)',
    description: 'Mendeteksi 16 digit identitas berlabel NIK atau KTP.',
    defaultSeverity: 'high',
    action: 'warn',
    enabled: true,
    exampleMasked: '3174••••••••1234',
  },
  {
    category: 'email',
    label: 'Alamat Email',
    description: 'Mendeteksi alamat email yang dapat merujuk ke pengguna atau pelanggan.',
    defaultSeverity: 'medium',
    action: 'warn',
    enabled: true,
    exampleMasked: 'bu••••@acme.example',
  },
  {
    category: 'phone',
    label: 'Nomor Telepon',
    description: 'Mendeteksi format nomor seluler Indonesia (+62/08) di dalam prompt.',
    defaultSeverity: 'medium',
    action: 'warn',
    enabled: true,
    exampleMasked: '+62 ••••-1234',
  },
  {
    category: 'internal_network',
    label: 'IP / Endpoint Internal',
    description: 'Mendeteksi rentang IP privat RFC1918 dan domain berakhiran .internal.',
    defaultSeverity: 'low',
    action: 'allow',
    enabled: true,
    exampleMasked: '10.24.•••.42',
  },
];

export const DEMO_INTEGRATIONS: IntegrationItem[] = [
  {
    id: 'int-browser',
    name: 'Browser Extension',
    type: 'Intersepsi Prompt',
    description: 'Rencana peringatan sebelum prompt ditempelkan ke web app AI.',
    status: 'not_connected',
    plannedScope: 'Peringatan lokal di tab browser',
  },
  {
    id: 'int-vscode',
    name: 'VS Code Extension',
    type: 'IDE Helper',
    description: 'Rencana pemeriksaan prompt & cuplikan kode sebelum dikirim dari editor.',
    status: 'not_connected',
    plannedScope: 'Workspace editor lokal',
  },
  {
    id: 'int-gateway',
    name: 'AI Gateway Proxy',
    type: 'Gateway',
    description: 'Simulasi alur kebijakan Block / Warn / Allow untuk prototype ini.',
    status: 'demo_only',
    plannedScope: 'Konsep arsitektur tahap lanjut',
  },
  {
    id: 'int-slack',
    name: 'Slack Security Alerts',
    type: 'Notifikasi',
    description: 'Rencana pengiriman ringkasan temuan tersamarkan ke kanal security.',
    status: 'not_connected',
    plannedScope: 'Hanya metadata aman, tanpa raw secret',
  },
  {
    id: 'int-siem',
    name: 'SIEM / Audit Log Export',
    type: 'Observability',
    description: 'Rencana ekspor jejak audit ke sistem logging organisasi.',
    status: 'not_connected',
    plannedScope: 'Menunggu keputusan retensi log',
  },
  {
    id: 'int-scanner',
    name: 'Local Rule Scanner',
    type: 'Engine Demo',
    description: 'Aturan regex deterministik yang berjalan langsung di browser saat ini.',
    status: 'demo_only',
    plannedScope: 'Aktif hanya sebagai simulasi lokal',
  },
];

export function buildInitialActivity(): ActivityEvent[] {
  const detectionEvents: ActivityEvent[] = DEMO_DETECTIONS.slice(0, 12).map((d) => ({
    id: `ACT-${d.id}`,
    timestamp: d.timestamp,
    hoursAgo: d.hoursAgo,
    type: 'detection',
    title: `${d.id} · ${STATUS_META[d.status].label}`,
    detail: `${d.maskedSnippet} pada ${d.destination} (${d.lineRef})`,
    actor: d.actor,
    workspaceId: d.workspaceId,
    detectionId: d.id,
    severity: d.severity,
    status: d.status,
  }));

  const eng24hScans = getScannedTotalForWorkspace('ws-eng', '24h');
  const sec24hScans = getScannedTotalForWorkspace('ws-sec', '24h');

  const metaEvents: ActivityEvent[] = [
    {
      id: 'ACT-SYS-ENG',
      timestamp: isoHoursAgo(0.4),
      hoursAgo: 0.4,
      type: 'scan',
      title: 'Batch demo Engineering Core selesai',
      detail: `${formatNumber(eng24hScans)} prompt sintetis dipindai pada rentang 24 jam (tanpa jaringan eksternal).`,
      actor: 'Sistem Demo',
      workspaceId: 'ws-eng',
    },
    {
      id: 'ACT-SYS-SEC',
      timestamp: isoHoursAgo(0.7),
      hoursAgo: 0.7,
      type: 'scan',
      title: 'Batch demo Security Review selesai',
      detail: `${formatNumber(sec24hScans)} prompt sintetis dipindai pada rentang 24 jam (tanpa jaringan eksternal).`,
      actor: 'Sistem Demo',
      workspaceId: 'ws-sec',
    },
    {
      id: 'ACT-POL-01',
      timestamp: isoHoursAgo(14),
      hoursAgo: 14,
      type: 'policy',
      title: 'Kebijakan API Key disetel ke Block (demo)',
      detail: 'Hanya berlaku pada simulasi UI lokal, belum memblokir provider AI.',
      actor: 'dina.k@acme.example',
    },
    {
      id: 'ACT-SES-ENG',
      timestamp: isoHoursAgo(26),
      hoursAgo: 26,
      type: 'session',
      title: 'Sesi workspace Engineering Core dimulai',
      detail: 'Lingkungan demo lokal menggunakan data sintetis.',
      actor: 'andi.pratama@acme.example',
      workspaceId: 'ws-eng',
    },
    {
      id: 'ACT-SES-SEC',
      timestamp: isoHoursAgo(29),
      hoursAgo: 29,
      type: 'session',
      title: 'Sesi workspace Security Review dimulai',
      detail: 'Lingkungan demo lokal untuk tinjauan kebijakan sintetis.',
      actor: 'dina.k@acme.example',
      workspaceId: 'ws-sec',
    },
  ];

  return [...metaEvents, ...detectionEvents].sort((a, b) => a.hoursAgo - b.hoursAgo);
}

export function formatNumber(value: number): string {
  return NUMBER_FMT.format(value);
}

export function formatRelativeTime(hoursAgo: number): string {
  if (hoursAgo < 1) {
    const mins = Math.max(1, Math.round(hoursAgo * 60));
    return `${formatNumber(mins)} menit lalu`;
  }
  if (hoursAgo < 24) {
    return `${formatNumber(Math.round(hoursAgo))} jam lalu`;
  }
  const days = Math.round(hoursAgo / 24);
  return `${formatNumber(days)} hari lalu`;
}

export function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return SHORT_DATE_FMT.format(date);
}

export const ALL_CATEGORIES: DetectionCategory[] = [
  'api_key',
  'credentials',
  'identity_id',
  'email',
  'phone',
  'internal_network',
];
