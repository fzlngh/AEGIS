import { useCallback, useEffect, useMemo, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { flushSync } from 'react-dom';
import type {
  ActivityEvent,
  DemoUser,
  DetectionCategory,
  MaskMode,
  PolicyAction,
  PolicyRule,
  RouteId,
  ThemeMode,
  ToastMessage,
} from './types';
import {
  DEFAULT_POLICIES,
  DEMO_DETECTIONS,
  WORKSPACES,
  buildInitialActivity,
} from './data/demoData';
import { AppShell } from './components/AppShell';
import { DetectionDetailDrawer } from './components/DetectionDetailDrawer';
import { ToastStack } from './components/Toast';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { DetectionsPage } from './pages/DetectionsPage';
import { PoliciesPage } from './pages/PoliciesPage';
import { IntegrationsPage } from './pages/IntegrationsPage';
import { ActivityPage } from './pages/ActivityPage';
import { SettingsPage } from './pages/SettingsPage';

const THEME_KEY = 'promptguard_theme';
const MASK_KEY = 'promptguard_mask_mode';
const SESSION_KEY = 'promptguard_demo_user';
const POLICIES_KEY = 'promptguard_demo_policies';

const APP_ROUTES: RouteId[] = [
  'dashboard',
  'detections',
  'policies',
  'integrations',
  'activity',
  'settings',
];

function parseHashRoute(): { route: RouteId; detectionId: string | null } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const valid: RouteId[] = ['login', 'register', ...APP_ROUTES];
  const route = valid.includes(pathPart as RouteId) ? (pathPart as RouteId) : 'login';
  let detectionId: string | null = null;
  if (route === 'detections' && queryPart) {
    const id = new URLSearchParams(queryPart).get('id');
    if (id && /^DET-\d{1,6}$/.test(id)) detectionId = id;
  }
  return { route, detectionId };
}

function isValidDemoUser(value: unknown): value is DemoUser {
  if (!value || typeof value !== 'object') return false;
  const u = value as Record<string, unknown>;
  return (
    typeof u.name === 'string' &&
    u.name.trim().length > 0 &&
    typeof u.email === 'string' &&
    u.email.trim().length > 0 &&
    typeof u.workspace === 'string' &&
    typeof u.role === 'string'
  );
}

function isValidPolicyList(value: unknown): value is PolicyRule[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  const actions = new Set(['block', 'warn', 'allow']);
  return value.every((item) => {
    if (!item || typeof item !== 'object') return false;
    const p = item as Record<string, unknown>;
    return (
      typeof p.category === 'string' &&
      typeof p.label === 'string' &&
      typeof p.description === 'string' &&
      typeof p.defaultSeverity === 'string' &&
      typeof p.action === 'string' &&
      actions.has(p.action) &&
      typeof p.enabled === 'boolean' &&
      typeof p.exampleMasked === 'string'
    );
  });
}

function readJson<T>(key: string, fallback: T, guard?: (value: unknown) => value is T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (guard && !guard(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [maskMode, setMaskMode] = useState<MaskMode>(() => {
    try {
      const saved = localStorage.getItem(MASK_KEY);
      return saved === 'partial' ? 'partial' : 'placeholder';
    } catch {
      return 'placeholder';
    }
  });

  const [user, setUser] = useState<DemoUser | null>(() =>
    readJson<DemoUser | null>(SESSION_KEY, null, (v): v is DemoUser | null => v === null || isValidDemoUser(v)),
  );

  const initialParsed = parseHashRoute();
  const [route, setRoute] = useState<RouteId>(() => {
    if (!user && initialParsed.route !== 'register') return 'login';
    if (user && (initialParsed.route === 'login' || initialParsed.route === 'register')) {
      return 'dashboard';
    }
    return initialParsed.route;
  });

  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string>(WORKSPACES[0].id);
  const [policies, setPolicies] = useState<PolicyRule[]>(() =>
    readJson<PolicyRule[]>(POLICIES_KEY, DEFAULT_POLICIES, isValidPolicyList),
  );
  const [activity, setActivity] = useState<ActivityEvent[]>(() => buildInitialActivity());
  const [detectionsCategory, setDetectionsCategory] = useState<DetectionCategory | 'all'>('all');
  const [selectedDetectionId, setSelectedDetectionId] = useState<string | null>(() =>
    user && initialParsed.route === 'detections' ? initialParsed.detectionId : null,
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#F1F5FC' : '#060B26');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Ignore storage quota errors in restricted browsers.
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(MASK_KEY, maskMode);
    } catch {
      // Ignore storage errors.
    }
  }, [maskMode]);

  useEffect(() => {
    try {
      localStorage.setItem(POLICIES_KEY, JSON.stringify(policies));
    } catch {
      // Ignore storage errors.
    }
  }, [policies]);

  useEffect(() => {
    const suffix =
      route === 'detections' && selectedDetectionId ? `?id=${encodeURIComponent(selectedDetectionId)}` : '';
    const targetHash = `#/${route}${suffix}`;
    if (window.location.hash !== targetHash) {
      // Replace history when only the detection query changes so Back never re-opens a closed drawer.
      if (parseHashRoute().route === route) {
        window.history.replaceState(null, '', targetHash);
      } else {
        window.location.hash = targetHash;
      }
    }
  }, [route, selectedDetectionId]);

  useEffect(() => {
    function onHashChange() {
      const next = parseHashRoute();
      if (!user && APP_ROUTES.includes(next.route)) {
        setRoute('login');
        setSelectedDetectionId(null);
      } else {
        setRoute(next.route);
        setSelectedDetectionId(next.route === 'detections' ? next.detectionId : null);
      }
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user]);

  const notify = useCallback((msg: Omit<ToastMessage, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    // Keep only the latest toast visible so notifications do not cover interactive actions.
    setToasts([{ ...msg, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const activeWorkspace = useMemo(
    () => WORKSPACES.find((w) => w.id === activeWorkspaceId) ?? WORKSPACES[0],
    [activeWorkspaceId],
  );

  const scopedDetections = useMemo(
    () =>
      activeWorkspaceId === 'ws-all'
        ? DEMO_DETECTIONS
        : DEMO_DETECTIONS.filter((d) => d.workspaceId === activeWorkspaceId),
    [activeWorkspaceId],
  );

  const scopedActivity = useMemo(
    () =>
      activeWorkspaceId === 'ws-all'
        ? activity
        : activity.filter((ev) => !ev.workspaceId || ev.workspaceId === activeWorkspaceId),
    [activity, activeWorkspaceId],
  );

  const appendActivity = useCallback(
    (ev: Omit<ActivityEvent, 'id' | 'timestamp' | 'hoursAgo'>) => {
      setActivity((prev) => [
        {
          ...ev,
          workspaceId: ev.workspaceId ?? activeWorkspaceId,
          id: `ACT-${Date.now()}`,
          timestamp: new Date().toISOString(),
          hoursAgo: 0.02,
        },
        ...prev,
      ]);
    },
    [activeWorkspaceId],
  );

  function handleAuthSuccess(demoUser: DemoUser, mode: 'login' | 'register') {
    setUser(demoUser);
    try {
      // Only non-secret demo profile fields are stored locally; passwords are never persisted.
      localStorage.setItem(SESSION_KEY, JSON.stringify(demoUser));
    } catch {
      // Ignore storage errors.
    }
    appendActivity({
      type: 'session',
      title: mode === 'login' ? 'Login demo berhasil' : 'Akun demo dibuat',
      detail: `Masuk ke workspace ${demoUser.workspace} (sesi lokal, tanpa server).`,
      actor: demoUser.email,
      workspaceId: 'ws-all',
    });
    setRoute('dashboard');
    notify({
      variant: 'success',
      title: mode === 'login' ? 'Masuk ke sesi demo lokal' : 'Akun demo berhasil dibuat',
      description: 'Tidak ada kredensial yang dikirim ke jaringan.',
    });
  }

  function handleLogout() {
    setUser(null);
    setSelectedDetectionId(null);
    setDetectionsCategory('all');
    setActivity(buildInitialActivity());
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors.
    }
    setRoute('login');
    notify({
      variant: 'info',
      title: 'Keluar dari sesi demo',
      description: 'Kembali ke halaman Login.',
    });
  }

  function handleNavigate(next: RouteId) {
    if (next !== 'detections') {
      setSelectedDetectionId(null);
    }
    setRoute(next);
  }

  const handleCloseDetection = useCallback(() => setSelectedDetectionId(null), []);

  function handleOpenDetection(id: string) {
    setSelectedDetectionId(id);
  }

  const selectedDetection = useMemo(
    () => (selectedDetectionId ? DEMO_DETECTIONS.find((d) => d.id === selectedDetectionId) ?? null : null),
    [selectedDetectionId],
  );

  function handleGoDetectionsFiltered(category?: DetectionCategory) {
    setDetectionsCategory(category ?? 'all');
    setSelectedDetectionId(null);
    setRoute('detections');
  }

  function handlePolicyAction(category: DetectionCategory, action: PolicyAction) {
    setPolicies((prev) =>
      prev.map((rule) => (rule.category === category ? { ...rule, action } : rule)),
    );
    const label = policies.find((p) => p.category === category)?.label ?? category;
    appendActivity({
      type: 'policy',
      title: `Kebijakan ${label} diubah ke ${action.toUpperCase()} (demo)`,
      detail: 'Hanya simulasi lokal, tidak menegakkan pemblokiran eksternal.',
      actor: user?.email ?? 'demo@acme.example',
      workspaceId: 'ws-all',
    });
    notify({
      variant: 'success',
      title: 'Kebijakan demo diperbarui',
      description: `${label} disetel ke ${action.toUpperCase()} (simulasi lokal).`,
    });
  }

  function handlePolicyToggle(category: DetectionCategory) {
    let nextEnabled = true;
    setPolicies((prev) =>
      prev.map((rule) => {
        if (rule.category !== category) return rule;
        nextEnabled = !rule.enabled;
        return { ...rule, enabled: nextEnabled };
      }),
    );
    const label = policies.find((p) => p.category === category)?.label ?? category;
    notify({
      variant: 'info',
      title: `${label} ${nextEnabled ? 'diaktifkan' : 'dinonaktifkan'}`,
      description: 'Berlaku hanya pada prototype lokal.',
    });
  }

  function handleResetPolicies() {
    setPolicies(DEFAULT_POLICIES);
    notify({
      variant: 'info',
      title: 'Kebijakan demo dikembalikan ke default',
    });
  }

  function handleResetDemoData() {
    setPolicies(DEFAULT_POLICIES);
    setMaskMode('placeholder');
    setActivity(buildInitialActivity());
    setActiveWorkspaceId(WORKSPACES[0].id);
    setDetectionsCategory('all');
    setSelectedDetectionId(null);
    notify({
      variant: 'success',
      title: 'Preferensi & data demo direset',
      description: 'Semua aturan kembali ke konfigurasi awal prototype.',
    });
  }

  const toggleTheme = useCallback((event?: ReactMouseEvent<HTMLElement>) => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!doc.startViewTransition || prefersReduced || !event) {
      setTheme(nextTheme);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );

    const transition = doc.startViewTransition(() => {
      document.documentElement.setAttribute('data-theme', nextTheme);
      flushSync(() => setTheme(nextTheme));
    });

    void transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    });
  }, [theme]);

  if (!user || route === 'login' || route === 'register') {
    return (
      <ErrorBoundary>
        {route === 'register' ? (
          <RegisterPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onRegister={(u) => handleAuthSuccess(u, 'register')}
            onGoLogin={() => setRoute('login')}
          />
        ) : (
          <LoginPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onLogin={(u) => handleAuthSuccess(u, 'login')}
            onGoRegister={() => setRoute('register')}
          />
        )}
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <AppShell
        route={route}
        onNavigate={handleNavigate}
        user={user}
        theme={theme}
        onToggleTheme={toggleTheme}
        workspaces={WORKSPACES}
        activeWorkspaceId={activeWorkspaceId}
        onSelectWorkspace={(id) => {
          setActiveWorkspaceId(id);
          setSelectedDetectionId(null);
          const ws = WORKSPACES.find((w) => w.id === id);
          if (ws) {
            notify({
              variant: 'info',
              title: `Workspace beralih ke ${ws.name}`,
              description: 'Menampilkan data sintetis demo sesuai cakupan workspace.',
            });
          }
        }}
        onLogout={handleLogout}
        detectionsCount={scopedDetections.length}
      >
        {route === 'dashboard' && (
          <DashboardPage
            detections={scopedDetections}
            userName={user.name}
            workspaceId={activeWorkspaceId}
            workspaceName={activeWorkspace.name}
            onOpenDetection={handleOpenDetection}
            onGoDetectionsFiltered={handleGoDetectionsFiltered}
          />
        )}

        {route === 'detections' && (
          <DetectionsPage
            detections={scopedDetections}
            workspaceName={activeWorkspace.name}
            initialCategory={detectionsCategory}
            onClearInitialCategory={() => setDetectionsCategory('all')}
            onSelectIdChange={setSelectedDetectionId}
          />
        )}

        {route === 'policies' && (
          <PoliciesPage
            policies={policies}
            onChangeAction={handlePolicyAction}
            onToggleEnabled={handlePolicyToggle}
            onResetPolicies={handleResetPolicies}
          />
        )}

        {route === 'integrations' && <IntegrationsPage onNotify={notify} />}

        {route === 'activity' && (
          <ActivityPage
            events={scopedActivity}
            workspaceName={activeWorkspace.name}
            onOpenDetection={handleOpenDetection}
          />
        )}

        {route === 'settings' && (
          <SettingsPage
            user={user}
            theme={theme}
            defaultMaskMode={maskMode}
            onSaveProfile={(nextName, nextWorkspace) => {
              const updated = { ...user, name: nextName, workspace: nextWorkspace };
              setUser(updated);
              try {
                localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
              } catch {
                // Ignore storage errors.
              }
              notify({
                variant: 'success',
                title: 'Profil demo disimpan lokal',
              });
            }}
            onSetTheme={setTheme}
            onSetDefaultMaskMode={(m) => {
              setMaskMode(m);
              notify({
                variant: 'info',
                title: `Format masking default: ${m === 'placeholder' ? 'Placeholder' : 'Mask parsial'}`,
              });
            }}
            onResetDemoData={handleResetDemoData}
            onLogout={handleLogout}
          />
        )}
      </AppShell>
      <DetectionDetailDrawer
        detection={selectedDetection}
        onClose={handleCloseDetection}
      />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </ErrorBoundary>
  );
}
