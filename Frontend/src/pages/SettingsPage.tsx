import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  LogOut,
  Moon,
  RotateCcw,
  Save,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import type { DemoUser, MaskMode, ThemeMode } from '../types';

function getFocusable(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => el.offsetParent !== null);
}

export function SettingsPage({
  user,
  theme,
  defaultMaskMode,
  onSaveProfile,
  onSetTheme,
  onSetDefaultMaskMode,
  onResetDemoData,
  onLogout,
}: {
  user: DemoUser;
  theme: ThemeMode;
  defaultMaskMode: MaskMode;
  onSaveProfile: (name: string, workspace: string) => void;
  onSetTheme: (theme: ThemeMode) => void;
  onSetDefaultMaskMode: (mode: MaskMode) => void;
  onResetDemoData: () => void;
  onLogout: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [workspace, setWorkspace] = useState(user.workspace);
  const [errors, setErrors] = useState<{ name?: string; workspace?: string }>({});
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const nameRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLInputElement>(null);
  const resetTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelResetRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setName(user.name);
    setWorkspace(user.workspace);
  }, [user.name, user.workspace]);

  useEffect(() => {
    if (!confirmResetOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const raf = window.requestAnimationFrame(() => {
      cancelResetRef.current?.focus();
    });

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setConfirmResetOpen(false);
        return;
      }
      if (e.key === 'Tab') {
        const focusable = getFocusable(modalRef.current);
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

    document.addEventListener('keydown', onKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      resetTriggerRef.current?.focus();
    };
  }, [confirmResetOpen]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: { name?: string; workspace?: string } = {};
    const trimmedName = name.trim();
    const trimmedWorkspace = workspace.trim();

    if (!trimmedName) next.name = 'Nama tampilan wajib diisi.';
    if (!trimmedWorkspace) next.workspace = 'Nama workspace wajib diisi.';

    setErrors(next);
    if (next.name) {
      nameRef.current?.focus();
      return;
    }
    if (next.workspace) {
      workspaceRef.current?.focus();
      return;
    }

    onSaveProfile(trimmedName, trimmedWorkspace);
  }

  function handleConfirmReset() {
    setConfirmResetOpen(false);
    onResetDemoData();
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title" translate="no">
            Settings
          </h1>
          <p className="page-subtitle">
            Kelola preferensi tampilan lokal, format penyamaran default, dan profil demo Anda.
          </p>
        </div>
      </div>

      <div className="cards-grid-2">
        <section className="card" aria-label="Profil akun demo">
          <div className="card-head">
            <div>
              <h2 className="card-title">Profil &amp; workspace demo</h2>
              <p className="card-desc">Hanya disimpan lokal di sesi browser.</p>
            </div>
            <span className="badge badge-accent" translate="no">
              Demo account
            </span>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="set-name">Nama pengguna</label>
              <input
                ref={nameRef}
                id="set-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Contoh: Andi Pratama…"
                className={`input${errors.name ? ' invalid' : ''}`}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? 'set-name-err' : undefined}
              />
              {errors.name && (
                <span id="set-name-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.name}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="set-ws">Nama workspace</label>
              <input
                ref={workspaceRef}
                id="set-ws"
                name="workspace"
                type="text"
                autoComplete="organization"
                placeholder="Contoh: Engineering Core…"
                className={`input${errors.workspace ? ' invalid' : ''}`}
                value={workspace}
                onChange={(e) => {
                  setWorkspace(e.target.value);
                  if (errors.workspace) setErrors((prev) => ({ ...prev, workspace: undefined }));
                }}
                aria-invalid={Boolean(errors.workspace)}
                aria-describedby={errors.workspace ? 'set-ws-err' : undefined}
              />
              {errors.workspace && (
                <span id="set-ws-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.workspace}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="set-email">Email demo</label>
              <input
                id="set-email"
                name="email"
                type="email"
                className="input"
                value={user.email}
                disabled
                aria-describedby="set-email-hint"
              />
              <span id="set-email-hint" className="field-hint">
                Email dummy dari sesi login lokal.
              </span>
            </div>

            <div>
              <button type="submit" className="btn btn-primary">
                <Save size={15} aria-hidden="true" />
                Simpan perubahan demo
              </button>
            </div>
          </form>
        </section>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <section className="card" aria-label="Tampilan dan preferensi scanner">
            <div className="card-head">
              <div>
                <h2 className="card-title">Preferensi tampilan</h2>
                <p className="card-desc">Pilihan tema bertahan setelah halaman dimuat ulang.</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="field">
                <span className="field-label" id="theme-group-label">
                  Tema antarmuka
                </span>
                <div className="segmented" role="group" aria-labelledby="theme-group-label">
                  <button
                    type="button"
                    className={`seg-btn${theme === 'dark' ? ' active' : ''}`}
                    aria-pressed={theme === 'dark'}
                    onClick={() => onSetTheme('dark')}
                  >
                    <Moon size={13} aria-hidden="true" />
                    <span translate="no">Dark</span>
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${theme === 'light' ? ' active' : ''}`}
                    aria-pressed={theme === 'light'}
                    onClick={() => onSetTheme('light')}
                  >
                    <Sun size={13} aria-hidden="true" />
                    <span translate="no">Light</span>
                  </button>
                </div>
              </div>

              <div className="field">
                <span className="field-label" id="mask-group-label">
                  Format penyamaran default di <span translate="no">Prompt Scanner</span>
                </span>
                <div className="segmented" role="group" aria-labelledby="mask-group-label">
                  <button
                    type="button"
                    className={`seg-btn${defaultMaskMode === 'placeholder' ? ' active' : ''}`}
                    aria-pressed={defaultMaskMode === 'placeholder'}
                    onClick={() => onSetDefaultMaskMode('placeholder')}
                  >
                    <span translate="no">Placeholder</span>
                  </button>
                  <button
                    type="button"
                    className={`seg-btn${defaultMaskMode === 'partial' ? ' active' : ''}`}
                    aria-pressed={defaultMaskMode === 'partial'}
                    onClick={() => onSetDefaultMaskMode('partial')}
                  >
                    Mask parsial
                  </button>
                </div>
                <span className="field-hint">
                  Contoh <span translate="no">placeholder</span>:{' '}
                  <span className="snippet-chip" translate="no">
                    [API_KEY_DISAMARKAN]
                  </span>{' '}
                  · Contoh parsial:{' '}
                  <span className="snippet-chip" translate="no">
                    sk-••••••123
                  </span>
                </span>
              </div>
            </div>
          </section>

          <section className="card" aria-label="Privasi dan batasan prototype">
            <div className="card-head">
              <div>
                <h2 className="card-title">Privasi &amp; batasan prototype</h2>
              </div>
            </div>
            <div className="notice" style={{ marginBottom: 14 }}>
              <ShieldCheck size={17} aria-hidden="true" />
              <div className="notice-body">
                <strong>Prototype ini belum siap untuk melindungi data produksi.</strong>
                <span className="notice-muted">
                  Tidak ada backend, database, autentikasi nyata, maupun koneksi ke provider AI.
                  Jangan menempelkan kredensial asli.
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                ref={resetTriggerRef}
                type="button"
                className="btn"
                onClick={() => setConfirmResetOpen(true)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Reset data &amp; kebijakan demo
              </button>
              <button type="button" className="btn btn-danger" onClick={onLogout}>
                <LogOut size={15} aria-hidden="true" />
                Keluar dari demo
              </button>
            </div>
          </section>
        </div>
      </div>

      {confirmResetOpen && (
        <div
          className="modal-backdrop center"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="reset-dialog-title"
          aria-describedby="reset-dialog-desc"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmResetOpen(false);
          }}
        >
          <div className="modal-dialog" ref={modalRef}>
            <div className="drawer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="kpi-icon-tile warning" aria-hidden="true">
                  <AlertTriangle size={20} />
                </span>
                <h2 id="reset-dialog-title" style={{ fontSize: 17 }}>
                  Reset data &amp; kebijakan demo?
                </h2>
              </div>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setConfirmResetOpen(false)}
                aria-label="Tutup konfirmasi reset"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <div className="drawer-body">
              <p id="reset-dialog-desc" style={{ fontSize: 13.5, color: 'var(--text-muted)', lineHeight: 1.55 }}>
                Tindakan ini mengembalikan semua kebijakan demo, mode penyamaran default, dan log
                aktivitas ke konfigurasi awal prototype. Sesi profil demo tetap aktif.
              </p>
            </div>
            <div className="drawer-footer">
              <button
                ref={cancelResetRef}
                type="button"
                className="btn"
                onClick={() => setConfirmResetOpen(false)}
              >
                Batal
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmReset}>
                <RotateCcw size={14} aria-hidden="true" />
                Ya, reset sekarang
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
