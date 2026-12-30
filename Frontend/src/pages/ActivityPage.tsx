import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  FilterX,
  ScanSearch,
  ShieldAlert,
  SlidersHorizontal,
  UserCheck,
} from 'lucide-react';
import type { ActivityEvent } from '../types';
import { formatNumber, formatRelativeTime, formatShortTimestamp } from '../data/demoData';
import { SeverityBadge, StatusBadge } from '../components/Badges';

const TYPES: Array<{ id: 'all' | ActivityEvent['type']; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'detection', label: 'Detection' },
  { id: 'scan', label: 'Scan' },
  { id: 'policy', label: 'Policy' },
  { id: 'session', label: 'Session' },
];

export function ActivityPage({
  events,
  workspaceName,
  onOpenDetection,
}: {
  events: ActivityEvent[];
  workspaceName: string;
  onOpenDetection: (id: string) => void;
}) {
  const [typeFilter, setTypeFilter] = useState<'all' | ActivityEvent['type']>('all');

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return events;
    return events.filter((e) => e.type === typeFilter);
  }, [events, typeFilter]);

  function renderIcon(type: ActivityEvent['type']) {
    if (type === 'detection') return <ShieldAlert size={16} aria-hidden="true" />;
    if (type === 'scan') return <ScanSearch size={16} aria-hidden="true" />;
    if (type === 'policy') return <SlidersHorizontal size={16} aria-hidden="true" />;
    return <UserCheck size={16} aria-hidden="true" />;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Activity</h1>
          <p className="page-subtitle">
            Log aktivitas demo lokal untuk workspace <strong>{workspaceName}</strong>. Isi prompt dan
            secret mentah tidak pernah dicatat di halaman ini.
          </p>
        </div>

        <div className="page-actions">
          <span className="badge badge-neutral tabular">
            {formatNumber(filtered.length)} dari {formatNumber(events.length)} aktivitas
          </span>
          <div className="segmented" role="group" aria-label="Filter jenis aktivitas">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`seg-btn${typeFilter === t.id ? ' active' : ''}`}
                translate={t.id === 'all' ? undefined : 'no'}
                aria-pressed={typeFilter === t.id}
                onClick={() => setTypeFilter(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section className="card card-flush" aria-label="Daftar aktivitas">
        {filtered.length === 0 ? (
          <div className="state-box">
            <div className="state-icon">
              <FilterX size={20} aria-hidden="true" />
            </div>
            <h3>Belum ada aktivitas untuk filter ini</h3>
            <p>Ubah filter atau lakukan aksi demo (seperti scan lokal atau ubah kebijakan).</p>
            <button type="button" className="btn btn-sm" onClick={() => setTypeFilter('all')}>
              Tampilkan semua
            </button>
          </div>
        ) : (
          <div className="activity-list">
            {filtered.map((ev) => (
              <div key={ev.id} className="activity-row">
                <span className="kpi-icon-tile" style={{ width: 38, height: 38, borderRadius: 12, flexShrink: 0 }}>
                  {renderIcon(ev.type)}
                </span>
                <div className="activity-content">
                  <div className="activity-title">
                    <span translate={ev.detectionId ? 'no' : undefined}>{ev.title}</span>
                    {ev.severity && <SeverityBadge severity={ev.severity} />}
                    {ev.status && <StatusBadge status={ev.status} />}
                  </div>
                  <div className="activity-detail">{ev.detail}</div>
                  <div className="activity-meta tabular">
                    <span className="mono" translate="no">
                      {ev.actor}
                    </span>{' '}
                    · {formatRelativeTime(ev.hoursAgo)} ({formatShortTimestamp(ev.timestamp)})
                  </div>
                </div>
                {ev.detectionId && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onOpenDetection(ev.detectionId!)}
                    aria-label={`Buka detail temuan ${ev.detectionId}`}
                  >
                    Detail
                    <ArrowUpRight size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="notice">
        <Activity size={16} aria-hidden="true" />
        <div className="notice-body">
          Aksi sesi saat ini (seperti jumlah temuan scan lokal atau perubahan kebijakan demo)
          hanya muncul selama tab terbuka dan memakai metadata aman saja.
        </div>
      </div>
    </>
  );
}
