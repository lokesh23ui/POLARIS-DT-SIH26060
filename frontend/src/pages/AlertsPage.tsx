import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, UserCheck } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import type { StationCode } from '../types';

export const AlertsPage: React.FC = () => {
  const { alerts, selectedStation, hasPermission, showToast, refreshCoreData } = useApp();
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [assignee, setAssignee] = useState<Record<string, string>>({});

  const filtered = useMemo(
    () =>
      alerts.filter((a) => {
        if (selectedStation !== 'ALL' && a.station?.code !== selectedStation) return false;
        if (severityFilter !== 'ALL' && a.severity !== severityFilter) return false;
        if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
        return true;
      }),
    [alerts, selectedStation, severityFilter, statusFilter]
  );

  const acknowledge = async (id: string, stationCode?: StationCode) => {
    try {
      await apiFetch(`/api/alerts/${id}/acknowledge`, {
        method: 'POST',
        offlineStation: stationCode || 'MAITRI',
        offlineEntityType: 'ALERT_ACK_OFFLINE',
        body: JSON.stringify({ alertId: id })
      });
      showToast('Alert acknowledged.', 'info');
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  const assign = async (id: string) => {
    const person = assignee[id] || 'Rohan Deshmukh';
    try {
      await apiFetch(`/api/alerts/${id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ assignedTo: person })
      });
      showToast(`Assigned alert to ${person}.`, 'info');
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  const resolve = async (id: string) => {
    try {
      await apiFetch(`/api/alerts/${id}/resolve`, {
        method: 'POST',
        body: JSON.stringify({})
      });
      showToast('Alert marked resolved.', 'info');
      await refreshCoreData();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Alert Intelligence Center</h2>
          <p className="text-xs text-polar-frost">
            Rule-Evaluated Operational Alerts — Generated Strictly from Station State, Thresholds &amp; Inventory Rules
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-polar-surface border border-polar-border text-polar-ice"
          >
            <option value="ALL">All Severities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="WARNING">WARNING</option>
            <option value="INFO">INFO</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-polar-surface border border-polar-border text-polar-ice"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
            <option value="RESOLVED">RESOLVED</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="polar-panel p-8 text-center text-xs text-polar-frost">
            No alerts match your current filters.
          </div>
        ) : (
          filtered.map((a) => (
            <div key={a.id} className="polar-panel p-4 space-y-2.5 text-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      a.severity === 'CRITICAL' ? 'text-red-400' : 'text-amber-400'
                    }`}
                  />
                  <span className="font-mono text-polar-cyan">{a.alertCode}</span>
                  <StatusBadge status={a.severity} />
                  <StatusBadge status={a.status} />
                  <span className="px-2 py-0.5 rounded bg-polar-surface border border-polar-border text-polar-frost">
                    {a.station?.code} • {a.type}
                  </span>
                </div>
                <span className="mono-num text-polar-frost">
                  {new Date(a.createdAt).toLocaleString()}
                </span>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-polar-ice">{a.title}</h3>
                <p className="text-polar-frost mt-1">{a.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 polar-card p-2.5">
                <div>
                  <span className="text-polar-frost">Current Value: </span>
                  <strong className="mono-num text-amber-300">{a.currentValue}</strong>
                </div>
                <div>
                  <span className="text-polar-frost">Configured Threshold: </span>
                  <strong className="mono-num text-polar-ice">{a.thresholdValue}</strong>
                </div>
                <div>
                  <span className="text-polar-frost">Assigned: </span>
                  <strong className="text-polar-cyan">{a.assignedTo || 'Unassigned'}</strong>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                <div className="text-polar-cyan">
                  <strong>Recommended Response:</strong> {a.recommendedAction}
                </div>

                {a.status !== 'RESOLVED' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {hasPermission('acknowledge_alerts') && a.status === 'ACTIVE' && (
                      <button
                        onClick={() => acknowledge(a.id, a.station?.code)}
                        className="px-2.5 py-1.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-300 font-medium"
                      >
                        Acknowledge
                      </button>
                    )}

                    {hasPermission('acknowledge_alerts') && (
                      <div className="flex items-center gap-1">
                        <select
                          value={assignee[a.id] || 'Rohan Deshmukh'}
                          onChange={(e) => setAssignee({ ...assignee, [a.id]: e.target.value })}
                          className="px-2 py-1 rounded bg-polar-bg border border-polar-border text-[11px]"
                        >
                          <option value="Rohan Deshmukh">Rohan Deshmukh</option>
                          <option value="Meera Nair">Meera Nair</option>
                          <option value="Capt. Vikram Rathore">Capt. Vikram Rathore</option>
                        </select>
                        <button
                          onClick={() => assign(a.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded border border-polar-border hover:border-polar-cyan"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Assign</span>
                        </button>
                      </div>
                    )}

                    {hasPermission('resolve_alerts') && (
                      <button
                        onClick={() => resolve(a.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-medium"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Resolve</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
