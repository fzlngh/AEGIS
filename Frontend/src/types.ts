export type ThemeMode = 'dark' | 'light';

export type RouteId =
  | 'login'
  | 'register'
  | 'dashboard'
  | 'scanner'
  | 'detections'
  | 'policies'
  | 'integrations'
  | 'activity'
  | 'settings';

export type TimeRange = '24h' | '7d' | '30d';

export type DetectionCategory =
  | 'api_key'
  | 'credentials'
  | 'email'
  | 'phone'
  | 'internal_network'
  | 'identity_id';

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low';

/**
 * Status semantics defined in PRD:
 * - Local scanner ONLY emits `detected` or `needs_review`.
 * - `confirmed_leak` is reserved for externally verified incidents and is NEVER produced by local scans.
 */
export type DetectionStatus =
  | 'detected'
  | 'blocked'
  | 'needs_review'
  | 'confirmed_leak';

export type LocalScanStatus = Extract<DetectionStatus, 'detected' | 'needs_review'>;

export type PolicyAction = 'block' | 'warn' | 'allow';

export type MaskMode = 'placeholder' | 'partial';

export interface DemoUser {
  name: string;
  email: string;
  workspace: string;
  role: string;
}

export interface WorkspaceOption {
  id: string;
  name: string;
  environment: string;
}

export interface DetectionRecord {
  id: string;
  timestamp: string; // ISO string relative to anchor
  hoursAgo: number;
  category: DetectionCategory;
  severity: SeverityLevel;
  status: Exclude<DetectionStatus, 'confirmed_leak'>;
  maskedSnippet: string;
  sourceApp: string;
  destination: string;
  lineRef: string;
  ruleName: string;
  actor: string;
  workspaceId: string;
  recommendation: string;
}

export interface LocalScanFinding {
  id: string;
  category: DetectionCategory;
  label: string;
  severity: SeverityLevel;
  status: LocalScanStatus;
  line: number;
  column: number;
  start: number;
  end: number;
  maskedSnippet: string;
  placeholder: string;
  ruleName: string;
  recommendation: string;
}

export interface ScanResult {
  findings: LocalScanFinding[];
  sanitizedPlaceholder: string;
  sanitizedPartial: string;
  scannedAt: string;
  charCount: number;
  lineCount: number;
  durationMs: number;
}

export interface PolicyRule {
  category: DetectionCategory;
  label: string;
  description: string;
  defaultSeverity: SeverityLevel;
  action: PolicyAction;
  enabled: boolean;
  exampleMasked: string;
}

export interface IntegrationItem {
  id: string;
  name: string;
  type: string;
  description: string;
  status: 'not_connected' | 'demo_only';
  plannedScope: string;
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  hoursAgo: number;
  type: 'scan' | 'detection' | 'policy' | 'session';
  title: string;
  detail: string;
  actor: string;
  workspaceId?: string;
  detectionId?: string;
  severity?: SeverityLevel;
  status?: DetectionStatus;
}

export interface ToastMessage {
  id: string;
  variant: 'info' | 'success' | 'warning' | 'error';
  title: string;
  description?: string;
}

export interface DailyBucket {
  label: string;
  scans: number;
  detections: number;
}
