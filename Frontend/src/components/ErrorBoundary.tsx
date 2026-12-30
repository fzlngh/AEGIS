import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Intentionally silent: never log prompt content or credentials to console.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="page-content" style={{ minHeight: '60vh', justifyContent: 'center' }}>
          <div className="card state-box" role="alert">
            <span className="kpi-icon-tile danger" aria-hidden="true">
              <AlertCircle size={22} />
            </span>
            <h3>Terjadi kesalahan pada tampilan demo</h3>
            <p>
              Halaman mengalami gangguan lokal. Tidak ada prompt atau kredensial yang dikirim
              keluar dari browser Anda.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ hasError: false })}
            >
              <RotateCcw size={15} aria-hidden="true" />
              Muat ulang tampilan
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
