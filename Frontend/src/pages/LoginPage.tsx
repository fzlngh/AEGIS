import { useRef, useState, type FormEvent, type MouseEvent } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
} from 'lucide-react';
import type { DemoUser, ThemeMode } from '../types';
import { BrandMark } from '../components/BrandMark';
import { DemoBadge } from '../components/Badges';
import { AuthTunnel } from '../components/AuthTunnel';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthHero({
  theme,
}: {
  theme: ThemeMode;
  onToggleTheme?: (event?: MouseEvent<HTMLElement>) => void;
}) {
  return <AuthTunnel theme={theme} />;
}

export function AuthFloatingNav({
  activeRoute,
  theme,
  onToggleTheme,
  onGoLogin,
  onGoRegister,
}: {
  activeRoute: 'login' | 'register';
  theme: ThemeMode;
  onToggleTheme: (event?: MouseEvent<HTMLElement>) => void;
  onGoLogin?: () => void;
  onGoRegister?: () => void;
}) {
  function nav(e: MouseEvent<HTMLAnchorElement>, cb?: () => void) {
    if (!cb || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    cb();
  }

  return (
    <header className="auth-floating-nav" aria-label="Navigasi autentikasi demo">
      <a
        href="#/login"
        className="auth-nav-brand"
        onClick={(e) => nav(e, onGoLogin)}
        aria-label="PromptGuard"
      >
        <BrandMark size={26} />
        <span translate="no">PROMPTGUARD</span>
      </a>

      <nav className="auth-nav-links" aria-label="Tautan akun demo">
        <span className="auth-nav-demo-badge">
          <DemoBadge label="Demo lokal" />
        </span>
        <a
          href="#/register"
          className={`auth-nav-link${activeRoute === 'register' ? ' active' : ''}`}
          aria-current={activeRoute === 'register' ? 'page' : undefined}
          onClick={(e) => nav(e, onGoRegister)}
          translate="no"
        >
          <UserPlus size={14} aria-hidden="true" />
          Create account
        </a>
        <a
          href="#/login"
          className={`auth-nav-link${activeRoute === 'login' ? ' active' : ''}`}
          aria-current={activeRoute === 'login' ? 'page' : undefined}
          onClick={(e) => nav(e, onGoLogin)}
          translate="no"
        >
          <KeyRound size={14} aria-hidden="true" />
          Login
        </a>
      </nav>

      <div className="auth-nav-actions">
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
      </div>
    </header>
  );
}

export function LoginPage({
  onLogin,
  onGoRegister,
  theme,
  onToggleTheme,
}: {
  onLogin: (user: DemoUser) => void;
  onGoRegister: () => void;
  theme: ThemeMode;
  onToggleTheme: (event?: MouseEvent<HTMLElement>) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const next: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      next.email = 'Email wajib diisi.';
    } else if (!EMAIL_RE.test(trimmedEmail)) {
      next.email = 'Format email tidak valid. Gunakan pola seperti nama@acme.example.';
    }

    if (!password) {
      next.password = 'Password wajib diisi.';
    } else if (password.length < 6) {
      next.password = 'Password minimal 6 karakter untuk simulasi demo.';
    }

    setErrors(next);
    if (next.email) {
      emailRef.current?.focus();
      return;
    }
    if (next.password) {
      passwordRef.current?.focus();
      return;
    }

    const rawName = trimmedEmail.split('@')[0].replace(/[._-]+/g, ' ');
    const displayName = rawName
      .split(' ')
      .filter(Boolean)
      .map((s) => s[0].toUpperCase() + s.slice(1))
      .join(' ');

    // Password is never persisted or logged.
    setPassword('');
    onLogin({
      name: displayName || 'Demo Engineer',
      email: trimmedEmail,
      workspace: 'Engineering Core',
      role: 'Engineer (Demo)',
    });
  }

  function fillDemo() {
    setEmail('andi.pratama@acme.example');
    setPassword('demo12345');
    setErrors({});
  }

  function handleRegisterLink(e: MouseEvent<HTMLAnchorElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onGoRegister();
  }

  return (
    <div className="auth-page">
      <AuthFloatingNav
        activeRoute="login"
        theme={theme}
        onToggleTheme={onToggleTheme}
        onGoRegister={onGoRegister}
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
            <DemoBadge label="Demo account" />
          </div>

          <div className="auth-card-head">
            <h1>Masuk ke PromptGuard</h1>
            <p>Masukkan email dan password sintetis untuk membuka sesi demo lokal.</p>
          </div>

          <div className="notice">
            <ShieldCheck size={17} aria-hidden="true" />
            <div className="notice-body">
              <strong>Akun demo — bukan login produksi.</strong>
              <span className="notice-muted">
                Validasi berjalan lokal di browser dan tidak mengirim kredensial ke jaringan.
              </span>
            </div>
          </div>

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="login-email">Email</label>
              <div className="input-icon-wrap">
                <Mail size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={emailRef}
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  placeholder="nama@acme.example…"
                  className={`input${errors.email ? ' invalid' : ''}`}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? 'login-email-err' : undefined}
                />
              </div>
              {errors.email && (
                <span id="login-email-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.email}
                </span>
              )}
            </div>

            <div className="field">
              <label htmlFor="login-password">Password</label>
              <div className="input-icon-wrap">
                <Lock size={16} className="input-leading" aria-hidden="true" />
                <input
                  ref={passwordRef}
                  id="login-password"
                  name="password"
                  type={showPass ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Minimal 6 karakter…"
                  className={`input has-trailing${errors.password ? ' invalid' : ''}`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
                  }}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={errors.password ? 'login-pass-err login-pass-hint' : 'login-pass-hint'}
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
              <span id="login-pass-hint" className="field-hint">
                Jangan gunakan password asli; password tidak pernah disimpan.
              </span>
              {errors.password && (
                <span id="login-pass-err" className="field-error" role="alert" aria-live="polite">
                  <AlertCircle size={13} aria-hidden="true" />
                  {errors.password}
                </span>
              )}
            </div>

            <button type="submit" className="btn btn-primary auth-submit-btn">
              Masuk ke Dashboard Demo
            </button>

            <button
              type="button"
              className="btn auth-submit-btn"
              onClick={fillDemo}
            >
              Isi akun demo sintetis
            </button>
          </form>

          <p style={{ fontSize: 13, color: 'var(--text-muted)', textAlign: 'center' }}>
            Belum punya akun demo?{' '}
            <a href="#/register" className="inline-link" onClick={handleRegisterLink} translate="no">
              Create account
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
