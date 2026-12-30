import { AlertTriangle, CheckCircle2, RotateCcw, ShieldAlert, ShieldBan } from 'lucide-react';
import type { DetectionCategory, PolicyAction, PolicyRule } from '../types';
import { PolicyActionBadge, SeverityBadge } from '../components/Badges';

const ACTIONS: Array<{ value: PolicyAction; label: string }> = [
  { value: 'block', label: 'Block' },
  { value: 'warn', label: 'Warn' },
  { value: 'allow', label: 'Allow' },
];

export function PoliciesPage({
  policies,
  onChangeAction,
  onToggleEnabled,
  onResetPolicies,
}: {
  policies: PolicyRule[];
  onChangeAction: (category: DetectionCategory, action: PolicyAction) => void;
  onToggleEnabled: (category: DetectionCategory) => void;
  onResetPolicies: () => void;
}) {
  const counts = policies.reduce(
    (acc, p) => {
      if (!p.enabled) {
        acc.disabled += 1;
        return acc;
      }
      acc[p.action] += 1;
      return acc;
    },
    { block: 0, warn: 0, allow: 0, disabled: 0 },
  );

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title" translate="no">
            Policies
          </h1>
          <p className="page-subtitle">
            Konfigurasi aturan demo per kategori data sensitif. Perubahan tersimpan lokal untuk
            simulasi label di <span translate="no">Prompt Scanner</span>.
          </p>
        </div>

        <div className="page-actions">
          <button type="button" className="btn" onClick={onResetPolicies}>
            <RotateCcw size={15} aria-hidden="true" />
            Reset default
          </button>
        </div>
      </div>

      <div className="notice notice-warning">
        <ShieldAlert size={18} aria-hidden="true" />
        <div className="notice-body">
          <strong>Simulasi kebijakan lokal.</strong>
          <span className="notice-muted">
            Opsi <span translate="no">Block / Warn / Allow</span> hanya mengubah tag simulasi pada
            pratinjau <span translate="no">Prompt Scanner</span> dan belum memblokir pengiriman
            prompt ke provider AI eksternal mana pun.
          </span>
        </div>
      </div>

      <section className="cards-grid-3" aria-label="Ringkasan kebijakan aktif">
        <div className="kpi-card">
          <div className="kpi-card-row">
            <div>
              <span className="kpi-label">
                Aksi <span translate="no">Block</span> (aktif)
              </span>
              <div className="kpi-value tabular" style={{ marginTop: 4 }}>
                {counts.block}
              </div>
              <span className="kpi-note">Kategori risiko tinggi dalam simulasi</span>
            </div>
            <span className="kpi-icon-tile danger" aria-hidden="true">
              <ShieldBan size={20} />
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-row">
            <div>
              <span className="kpi-label">
                Aksi <span translate="no">Warn</span> (aktif)
              </span>
              <div className="kpi-value tabular" style={{ marginTop: 4 }}>
                {counts.warn}
              </div>
              <span className="kpi-note">Peringatan tinjauan sebelum menyalin</span>
            </div>
            <span className="kpi-icon-tile warning" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-row">
            <div>
              <span className="kpi-label">
                Aksi <span translate="no">Allow</span> (aktif)
              </span>
              <div className="kpi-value tabular" style={{ marginTop: 4 }}>
                {counts.allow}
              </div>
              <span className="kpi-note">
                {counts.disabled > 0
                  ? `${counts.disabled} aturan dinonaktifkan sementara`
                  : 'Dicatat tanpa penahanan simulasi'}
              </span>
            </div>
            <span className="kpi-icon-tile success" aria-hidden="true">
              <CheckCircle2 size={20} />
            </span>
          </div>
        </div>
      </section>

      <section className="card card-flush" aria-label="Tabel kebijakan per kategori">
        <div className="table-wrap">
          <table className="data-table table-mobile-cards">
            <thead>
              <tr>
                <th>Aktif</th>
                <th>Kategori</th>
                <th>Severity default</th>
                <th>Contoh tersamarkan</th>
                <th>Tindakan demo</th>
              </tr>
            </thead>
            <tbody>
              {policies.map((rule) => (
                <tr key={rule.category} className={rule.enabled ? undefined : 'row-muted'}>
                  <td data-label="Aktif">
                    <button
                      type="button"
                      className={`switch-btn${rule.enabled ? ' on' : ''}`}
                      role="switch"
                      aria-checked={rule.enabled}
                      aria-label={`${rule.enabled ? 'Nonaktifkan' : 'Aktifkan'} kebijakan ${rule.label}`}
                      onClick={() => onToggleEnabled(rule.category)}
                    >
                      <span className="switch-thumb" aria-hidden="true" />
                    </button>
                  </td>
                  <td data-label="Kategori" className="cell-stack">
                    <div style={{ fontWeight: 650 }}>{rule.label}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)', maxWidth: 360 }}>
                      {rule.description}
                    </div>
                  </td>
                  <td data-label="Severity">
                    <SeverityBadge severity={rule.defaultSeverity} />
                  </td>
                  <td data-label="Contoh">
                    <span className="snippet-chip" translate="no">
                      {rule.exampleMasked}
                    </span>
                  </td>
                  <td data-label="Tindakan demo" className="cell-stack">
                    <div className="policy-actions-cell">
                      <div
                        className="segmented"
                        role="group"
                        aria-label={`Pilih aksi simulasi untuk ${rule.label}`}
                      >
                        {ACTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`seg-btn${rule.action === opt.value ? ' active' : ''}`}
                            aria-pressed={rule.action === opt.value}
                            disabled={!rule.enabled}
                            onClick={() => onChangeAction(rule.category, opt.value)}
                            translate="no"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <PolicyActionBadge action={rule.action} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
