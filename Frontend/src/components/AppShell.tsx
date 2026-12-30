import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import {
  Activity,
  Building2,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  ScanSearch,
  Settings,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  X,
} from 'lucide-react';
import type { DemoUser, RouteId, ThemeMode, WorkspaceOption } from '../types';
import { BrandMark } from './BrandMark';

interface NavItem {
  id: RouteId;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

const SIDEBAR_KEY = 'promptguard_sidebar_collapsed';

const ROUTE_LABELS: Record<RouteId, string> = {
  login: 'Login',
  register: 'Create account',
  dashboard: 'Dashboard',
  scanner: 'Prompt Scanner',
  detections: 'Detections',
  policies: 'Policies',
  integrations: 'Integrations',
  activity: 'Activity',
  settings: 'Settings',
};

function readSidebarPreference(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_KEY) === '1';
  } catch {
    return false;
  }
}

function getFocusable(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

export function AppShell({
  route,
  onNavigate,
  user,
  theme,
  onToggleTheme,
  workspaces,
  activeWorkspaceId,
  onSelectWorkspace,
  onLogout,
  detectionsCount,
  children,
}: {
  route: RouteId;
  onNavigate: (r: RouteId) => void;
  user: DemoUser;
  theme: ThemeMode;
  onToggleTheme: () => void;
  workspaces: WorkspaceOption[];
  activeWorkspaceId: string;
  onSelectWorkspace: (id: string) => void;
  onLogout: () => void;
  detectionsCount: number;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState<boolean>(readSidebarPreference);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 900px)').matches : false,
  );

  const sidebarRef = useRef<HTMLElement>(null);
  const mobileCloseBtnRef = useRef<HTMLButtonElement>(null);
  const mobileOpenBtnRef = useRef<HTMLButtonElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const restoreFocusToMenuRef = useRef(true);

  const mainNav: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'scanner', label: 'Prompt Scanner', icon: ScanSearch },
    { id: 'detections', label: 'Detections', icon: ShieldAlert, badge: detectionsCount },
    { id: 'policies', label: 'Policies', icon: SlidersHorizontal },
    { id: 'integrations', label: 'Integrations', icon: Plug },
    { id: 'activity', label: 'Activity', icon: Activity },
  ];

  const systemNav: NavItem[] = [{ id: 'settings', label: 'Settings', icon: Settings }];

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (!e.matches) setMobileOpen(false);
    };
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
    } catch {
      // Ignore storage quota errors in restricted browsers.
    }
  }, [collapsed]);

  // Mobile drawer scroll lock, focus move & focus restore.
  useEffect(() => {
    if (!mobileOpen || !isMobile) return;
    restoreFocusToMenuRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const raf = window.requestAnimationFrame(() => {
      mobileCloseBtnRef.current?.focus();
    });

    function onDrawerKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMobileOpen(false);
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable(sidebarRef.current);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', onDrawerKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onDrawerKey);
      document.body.style.overflow = prevOverflow;
      if (restoreFocusToMenuRef.current) {
        mobileOpenBtnRef.current?.focus();
      }
    };
  }, [mobileOpen, isMobile]);

  // Profile dropdown Escape & click-outside.
  useEffect(() => {
    if (!profileOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setProfileOpen(false);
        profileTriggerRef.current?.focus();
      }
    }
    function handleClickOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [profileOpen]);

  const initials =
    user.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'PG';

  const effectiveCollapsed = collapsed && !isMobile;
  const pageLabel = ROUTE_LABELS[route];

  function go(id: RouteId) {
    onNavigate(id);
    if (mobileOpen) {
      restoreFocusToMenuRef.current = false;
      setMobileOpen(false);
      window.requestAnimationFrame(() => mainRef.current?.focus());
    }
    setProfileOpen(false);
  }

  function handleNavClick(e: ReactMouseEvent<HTMLAnchorElement>, id: RouteId) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go(id);
  }

  return (
    <div className={`app-shell${effectiveCollapsed ? ' sidebar-collapsed' : ''}`}>
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      {mobileOpen && isMobile && (
        <div
          className="drawer-backdrop"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        ref={sidebarRef}
        className={`sidebar${mobileOpen && isMobile ? ' mobile-open' : ''}`}
        role={mobileOpen && isMobile ? 'dialog' : undefined}
        aria-modal={mobileOpen && isMobile ? true : undefined}
        aria-label="Navigasi utama"
        aria-hidden={isMobile && !mobileOpen ? true : undefined}
      >
        <div className="sidebar-top">
          <a
            href="#/dashboard"
            className="brand-btn"
            onClick={(e) => handleNavClick(e, 'dashboard')}
            aria-label="PromptGuard — kembali ke Dashboard"
          >
            <BrandMark size={32} />
            {!effectiveCollapsed && (
              <span className="brand-text">
                <span className="brand-name" translate="no">
                  PromptGuard
                </span>
                <span className="brand-sub">Demo lokal MVP</span>
              </span>
            )}
          </a>

          <button
            ref={mobileCloseBtnRef}
            type="button"
            className="btn-icon mobile-menu-btn"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup menu navigasi"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="sidebar-divider" aria-hidden="true" />

        <nav className="sidebar-nav" aria-label="Menu halaman">
          {!effectiveCollapsed && <div className="nav-section-label">Utama</div>}
          {mainNav.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className={`nav-item${active ? ' active' : ''}${effectiveCollapsed ? ' nav-item-collapsed' : ''}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={active ? 'page' : undefined}
                title={effectiveCollapsed ? item.label : undefined}
                aria-label={effectiveCollapsed ? item.label : undefined}
              >
                <span className="nav-icon-tile" aria-hidden="true">
                  <Icon size={15} />
                </span>
                {!effectiveCollapsed && <span translate="no">{item.label}</span>}
                {!effectiveCollapsed && typeof item.badge === 'number' && (
                  <span className="nav-count tabular">{item.badge}</span>
                )}
              </a>
            );
          })}

          {!effectiveCollapsed && (
            <div className="nav-section-label" style={{ marginTop: 10 }}>
              Sistem
            </div>
          )}
          {systemNav.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <a
                key={item.id}
                href={`#/${item.id}`}
                className={`nav-item${active ? ' active' : ''}${effectiveCollapsed ? ' nav-item-collapsed' : ''}`}
                onClick={(e) => handleNavClick(e, item.id)}
                aria-current={active ? 'page' : undefined}
                title={effectiveCollapsed ? item.label : undefined}
                aria-label={effectiveCollapsed ? item.label : undefined}
              >
                <span className="nav-icon-tile" aria-hidden="true">
                  <Icon size={15} />
                </span>
                {!effectiveCollapsed && <span translate="no">{item.label}</span>}
              </a>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!effectiveCollapsed && (
            <div className="sidebar-promo-card">
              <span className="sidebar-promo-icon" aria-hidden="true">
                <ShieldCheck size={17} />
              </span>
              <div className="sidebar-promo-title">Mode demo lokal</div>
              <div className="sidebar-promo-copy">
                Prompt diproses di browser Anda. Tidak dikirim ke AI atau backend.
              </div>
              <a
                href="#/scanner"
                className="sidebar-promo-cta"
                onClick={(e) => handleNavClick(e, 'scanner')}
              >
                <ScanSearch size={14} aria-hidden="true" />
                Pindai prompt
              </a>
            </div>
          )}
          <button
            type="button"
            className={`nav-item desktop-collapse-btn${effectiveCollapsed ? ' nav-item-collapsed' : ''}`}
            onClick={() => setCollapsed((c) => !c)}
            aria-label={effectiveCollapsed ? 'Perluas sidebar' : 'Ringkas sidebar'}
            aria-expanded={!effectiveCollapsed}
            title={effectiveCollapsed ? 'Perluas sidebar' : 'Ringkas sidebar'}
          >
            <span className="nav-icon-tile" aria-hidden="true">
              {effectiveCollapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
            </span>
            {!effectiveCollapsed && <span>Ringkas sidebar</span>}
          </button>
        </div>
      </aside>

      <div className="app-main-col">
        <header className="topbar">
          <div className="topbar-left">
            <button
              ref={mobileOpenBtnRef}
              type="button"
              className="btn-icon mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen && isMobile}
            >
              <Menu size={18} aria-hidden="true" />
            </button>

            <div className="topbar-breadcrumb">
              <span className="topbar-crumb-path">
                <span className="topbar-breadcrumb-prefix">
                  Halaman <span aria-hidden="true">/</span>{' '}
                </span>
                <strong translate="no">{pageLabel}</strong>
              </span>
              <span className="topbar-crumb-title" translate="no">
                {pageLabel}
              </span>
            </div>
          </div>

          <div className="topbar-right">
            <div className="workspace-select-wrap">
              <Building2
                size={14}
                style={{ color: 'var(--text-subtle)', flexShrink: 0 }}
                aria-hidden="true"
              />
              <label htmlFor="workspace-select" className="sr-only">
                Pilih workspace demo
              </label>
              <select
                id="workspace-select"
                name="workspace"
                className="workspace-select"
                value={activeWorkspaceId}
                onChange={(e) => onSelectWorkspace(e.target.value)}
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>

            <span
              className="demo-status-chip"
              aria-label="Demo lokal offline"
              title="Pemindaian hanya berjalan lokal dengan data sintetis"
            >
              <span className="demo-dot" aria-hidden="true" />
              <span className="demo-status-text">Demo lokal · Offline</span>
            </span>

            <button
              type="button"
              className="btn-icon"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan tema terang' : 'Aktifkan tema gelap'}
              title={theme === 'dark' ? 'Ganti ke tema terang' : 'Ganti ke tema gelap'}
            >
              {theme === 'dark' ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
            </button>

            <div className="profile-menu-wrap" ref={profileRef}>
              <button
                ref={profileTriggerRef}
                type="button"
                className="profile-btn"
                onClick={() => setProfileOpen((o) => !o)}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Menu akun demo"
              >
                <span className="avatar" aria-hidden="true">
                  {initials}
                </span>
                <span className="profile-name">{user.name}</span>
                <ChevronDown
                  size={14}
                  style={{ color: 'var(--text-subtle)', flexShrink: 0 }}
                  aria-hidden="true"
                />
              </button>

              {profileOpen && (
                <div className="profile-dropdown" role="menu" aria-label="Akun demo">
                  <div className="profile-dropdown-head">
                    <div className="profile-dropdown-name">{user.name}</div>
                    <div className="profile-dropdown-email">{user.email}</div>
                    <div style={{ marginTop: 6 }}>
                      <span className="badge badge-accent" translate="no">
                        Demo account
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item"
                    onClick={() => go('settings')}
                  >
                    <Settings size={15} aria-hidden="true" />
                    Pengaturan workspace
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item danger"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogout();
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    Keluar dari demo
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" ref={mainRef} className="page-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
