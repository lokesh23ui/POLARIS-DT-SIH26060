import React from 'react';

interface Props {
  status: string;
}

const STYLE_MAP: Record<string, string> = {
  OPERATIONAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  NOMINAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  NORMAL: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  ONLINE: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  RUNNING: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  SYNCED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  COMPLETED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  DELIVERED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  RESOLVED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  GOOD: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',

  WARNING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  DEGRADED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'LOW STOCK': 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  LIMITED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  HIGH_LATENCY: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  ACKNOWLEDGED: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  IN_PROGRESS: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  IN_TRANSIT: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  SYNCING: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
  QUEUED: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  PENDING: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
  OPEN: 'bg-sky-500/15 text-sky-300 border-sky-500/30',

  CRITICAL: 'bg-red-500/15 text-red-300 border-red-500/40',
  ALERT: 'bg-red-500/15 text-red-300 border-red-500/40',
  FAULT: 'bg-red-500/15 text-red-300 border-red-500/40',
  OFFLINE: 'bg-red-500/15 text-red-300 border-red-500/40',
  EXPIRED: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
  ACTIVE: 'bg-red-500/15 text-red-300 border-red-500/40',
  CONFLICT: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
  FAILED: 'bg-red-500/15 text-red-300 border-red-500/40'
};

export const StatusBadge: React.FC<Props> = ({ status }) => {
  const key = status.toUpperCase();
  const cls = STYLE_MAP[key] || 'bg-slate-500/15 text-slate-300 border-slate-500/30';
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${cls}`}>
      {status}
    </span>
  );
};
