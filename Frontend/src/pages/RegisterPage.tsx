import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { DemoUser, ThemeMode } from '../types';
import { BrandMark } from '../components/BrandMark';
import { DemoBadge } from '../components/Badges';
import { AuthTunnel } from '../components/AuthTunnel';
import { AuthFloatingNav } from './LoginPage';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage({
  onRegister,
  onGoLogin,
  theme,
  onToggleTheme,
}: {
  onRegister: (user: DemoUser) => void;
  onGoLogin: () => void;
  theme: ThemeMode;
  onToggleTheme: (event?: MouseEvent<HTMLElement>) => void;
}) {
  const [name, setName] = useState('');
  const [workspace, setWorkspace] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    workspace?: string;
    email?: string;
    password?: string;
  }>({});

  const nameRef = useRef<HTMLInputElement>(null);
  const workspaceRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const trimmedName = name.trim();
    const trimmedWorkspace = workspace.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName) next.name = 'Nama pengguna wajib diisi.';
    if (!trimmedWorkspace) next.workspace = 'Nama workspace wajib diisi.';
    if (!trimmedEmail) {
      next.email = 'Email wajib diisi.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      next.email = 'Format email tidak valid. Gunakan pola seperti dina@acme.example.';
    }
    if (!password) {
      next.password = 'Password wajib diisi.';
    } else if (password.length < 8) {
      next.password = 'Password minimal 8 karakter untuk akun demo.';
    }

    setErrors(next);
    if (next.name) {
      nameRef.current?.focus();
      return;
    }
    if (next.workspace) {
      workspaceRef.current?.focus();
      return;
    }
    if (next.email) {
      emailRef.current?.focus();
      return;
    }
    if (next.password) {
      passwordRef.current?.focus();
      return;
    }

    // Password is never persisted or logged.
    setPassword('');
    onRegister({
      name: trimmedName,
      email: trimmedEmail,
      workspace: trimmedWorkspace,
      role: 'Owner (Demo)',
    });
  }

  function handleLoginLink(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onGoLogin();
  }

  return (
    <div className="auth-page">
      <AuthFloatingNav
        activeRoute="register"
        theme={theme}
        onToggleTheme={onToggleTheme}
        onGoLogin={onGoLogin}
      />

      <AuthTunnel theme={theme} />

      <main className="auth-form-side">
        <div className="auth-card">
          <div className="auth-card-brand">
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <BrandMark size={30} />
              <span translate="no" style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>
                PromptGuard
              </span>
            </div>
            <DemoBadge label="Simulasi lokal" />
          </div>

          <div className="auth-card-head">
            <h1 translate="no">Create account</h1>
            <p>Buat akun demo lokal untuk mencoba alur workspace PromptGuard.</p>
          </div>

          <div className="notice">
            <ShieldCheck size={17} aria-hidden="true" />
            <div className="notice-body">
              <strong>Tidak membuat akun produksi.</strong>
              <span className="notice-muted">
                Jangan gunakan password asli Anda; data ini hanya dipakai di sesi browser.
              </span>
            </div>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="reg-name">Nama pengguna</label>
              <div className="input-icon-wrap">
                <User size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={nameRef}
                  id="reg-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Contoh: Dina Kusuma…"
                  className={`input${errors.name ? ' invalid' : ''}`}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'reg-name-err' : undefined}
                />
              </div>
              {errors.name && (
                <span id="reg-name-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.name}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-workspace">Nama workspace</label>
              <div className="input-icon-wrap">
                <Building2 size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={workspaceRef}
                  id="reg-workspace"
                  name="workspace"
                  type="text"
                  autoComplete="organization"
                  placeholder="Contoh: Platform Engineering…"
                  className={`input${errors.workspace ? ' invalid' : ''}`}
                  value={workspace}
                  onChange={(e) => {
                    setWorkspace(e.target.value);
                    if (errors.workspace) setErrors((prev) => ({ ...prev, workspace: undefined }));
                  }}
                  aria-invalid={Boolean(errors.workspace)}
                  aria-describedby={errors.workspace ? 'reg-ws-err' : undefined}
                />
              </div>
              {errors.workspace && (
                <span id="reg-ws-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.workspace}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email</label>
              <div className="input-icon-wrap">
                <Mail size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={emailRef}
                  id="reg-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="dina@acme.example…"
                  className={`input${errors.email ? ' invalid' : ''}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'reg-email-err' : undefined}
                />
              </div>
              {errors.email && (
                <span id="reg-email-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.email}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={passwordRef}
                  id="reg-password"
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimal 8 karakter (dummy)…"
                  className={`input has-trailing${errors.password ? ' invalid' : ''}`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'reg-pass-err reg-pass-hint' : 'reg-pass-hint'}
                />
                <button
                  type="button"
                  className="btn-icon input-trailing"
                  style={{ border: 'none', background: 'transparent' }}
                  onClick={() => setShowPass((s) => !s)}
                  aria-pressed={showPass}
                  aria-label={showPass ? 'Sembunyikan password' : 'Tampilkan password'}
                >
                  {showPass ? (
                    <EyeOff size={15} aria-hidden="true" />
                  ) : (
                    <Eye size={15} aria-hidden="true" />
                  )}
                </button>
              </div>
              <span id="reg-pass-hint" className="field-hint">
                Password hanya divalidasi lokal dan tidak pernah disimpan.
              </span>
              {errors.password && (
                <span id="reg-pass-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.password}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary auth-submit-btn">
              Buat Akun Demo &amp; Masuk
            </button>
          </form>

          <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
            Sudah punya akun demo?{' '}
            <a href="#/login" className="inline-link" onClick={handleLoginLink} translate="no">
              Login
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
