import React, { useEffect, useState } from 'react';
import { CloudOff, Database, PlusCircle, RefreshCw, Satellite, Wifi } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../services/api';
import { enqueueOfflineEvent, getQueuedEvents, OfflineQueueItem } from '../services/offlineDb';
import type { ConnectivityMode, SyncEvent } from '../types';

const MODES: Array<{ mode: ConnectivityMode; label: string; desc: string }> = [
  { mode: 'NORMAL', label: 'NORMAL CONNECTIVITY', desc: 'Full VSAT/cloud link with live WebSocket telemetry' },
  { mode: 'LIMITED', label: 'LIMITED BANDWIDTH', desc: 'Throttled satellite link (~420ms simulated latency)' },
  { mode: 'HIGH_LATENCY', label: 'HIGH LATENCY', desc: 'Geostationary polar pass delay (~950ms simulated RTT)' },
  { mode: 'OFFLINE', label: 'OFFLINE', desc: 'Zero cloud sync; serves IndexedDB cache & queues local edits' },
  { mode: 'RECONNECTING', label: 'RECONNECTING', desc: 'Restores link & executes store-and-forward queue flush' }
];

export const OfflineSyncPage: React.FC = () => {
  const { connectivityMode, setConnectivityMode, lastSyncAt, queuedCount, syncing, syncNow, showToast, hasPermission } = useApp();
  const canManageSync = hasPermission('sync_manage');
  const [localQueue, setLocalQueue] = useState<OfflineQueueItem[]>([]);
  const [serverEvents, setServerEvents] = useState<SyncEvent[]>([]);

  const loadSyncState = async () => {
    const q = await getQueuedEvents();
    setLocalQueue(q);
    try {
      const evs = await apiFetch<SyncEvent[]>('/api/sync/events');
      setServerEvents(evs);
    } catch {
      // offline fallback handled
    }
  };

  useEffect(() => {
    void loadSyncState();
  }, [queuedCount, connectivityMode]);

  const queueTestInspection = async (forceConflict = false) => {
    const eventId = `off-evt-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
    await enqueueOfflineEvent({
      eventId,
      stationCode: 'MAITRI',
      entityType: forceConflict ? 'CONFLICT_TEST_EVENT' : 'FIELD_INSPECTION_NOTE',
      payload: {
        note: forceConflict
          ? 'Simulated stale field log from offline handheld'
          : 'Simulated offline field inspection log recorded in IndexedDB',
        recordedOffline: true
      },
      clientTimestamp: forceConflict
        ? new Date(Date.now() - 86400000 * 3).toISOString()
        : new Date().toISOString(),
      status: 'QUEUED',
      retryCount: 0,
      forceConflict
    });
    showToast(
      forceConflict
        ? 'Queued stale-timestamp test event in IndexedDB to demonstrate conflict handling.'
        : 'Queued offline inspection record in IndexedDB.',
      'info'
    );
    await loadSyncState();
  };

  const resolveConflict = async (id: string, resolution: 'ACCEPT_CLIENT' | 'KEEP_SERVER') => {
    try {
      await apiFetch(`/api/sync/resolve-conflict/${id}`, {
        method: 'POST',
        body: JSON.stringify({ resolution })
      });
      showToast(`Conflict resolved (${resolution}).`, 'info');
      await loadSyncState();
    } catch (err) {
      showToast((err as Error).message, 'warn');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-polar-ice">Low-Connectivity &amp; Offline-First Synchronization</h2>
          <p className="text-xs text-polar-frost">
            Interactive Satellite Link Simulator, IndexedDB Store-and-Forward Queue &amp; Conflict Resolution
          </p>
        </div>

        <button
          onClick={async () => {
            await syncNow();
            await loadSyncState();
          }}
          disabled={!canManageSync || syncing || connectivityMode === 'OFFLINE'}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-polar-arctic text-slate-950 font-semibold text-xs disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          <span>{syncing ? 'Synchronizing...' : 'Synchronize Queued Records'}</span>
        </button>
      </div>

      {/* Interactive Connectivity Simulator */}
      <div className="polar-panel p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
            <Satellite className="w-4 h-4 text-polar-cyan" />
            <span>Interactive Connectivity Simulator</span>
          </h3>
          <div className="text-xs text-polar-frost">
            Last Successful Sync:{' '}
            <strong className="mono-num text-polar-ice">
              {lastSyncAt ? new Date(lastSyncAt).toLocaleString() : 'Not synced yet'}
            </strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {MODES.map((m) => {
            const active = connectivityMode === m.mode;
            return (
              <button
                key={m.mode}
                disabled={!canManageSync}
                onClick={() => setConnectivityMode(m.mode)}
                className={`p-3 rounded-lg border text-left transition-all text-xs disabled:opacity-60 ${
                  active
                    ? m.mode === 'OFFLINE'
                      ? 'bg-red-500/20 border-red-400 text-red-100'
                      : 'bg-polar-arctic/20 border-polar-cyan text-polar-ice'
                    : 'bg-polar-surface border-polar-border text-polar-frost hover:border-polar-arctic/50'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{m.label}</span>
                  {m.mode === 'OFFLINE' ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
                </div>
                <p className="text-[11px] opacity-85 mt-1">{m.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* IndexedDB Client Queue + Demonstration Controls */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="polar-panel p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-polar-ice flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-300" />
              <span>Local IndexedDB Event Queue ({localQueue.length})</span>
            </h3>
            {canManageSync && (
              <div className="flex items-center gap-2 text-xs">
                <button
                  onClick={() => queueTestInspection(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-polar-arctic/40 text-polar-cyan hover:bg-polar-arctic/15"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Queue Offline Log</span>
                </button>
                <button
                  onClick={() => queueTestInspection(true)}
                  className="px-2.5 py-1 rounded border border-amber-500/40 text-amber-300 hover:bg-amber-500/15"
                >
                  Queue Conflict Test
                </button>
              </div>
            )}
          </div>

          {localQueue.length === 0 ? (
            <div className="polar-card p-6 text-center text-xs text-polar-frost">
              IndexedDB queue is empty. Switch to <strong>OFFLINE</strong> mode, perform an action (or click &ldquo;Queue Offline Log&rdquo;), then switch back to <strong>NORMAL CONNECTIVITY</strong> to watch automatic store-and-forward synchronization.
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {localQueue.map((item) => (
                <div key={item.eventId} className="polar-card p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-polar-cyan">{item.eventId}</span>
                    <StatusBadge status={item.status} />
                  </div>
                  <div className="text-polar-ice font-medium">
                    {item.stationCode} • {item.entityType}
                  </div>
                  <div className="text-[11px] text-polar-frost">
                    Client TS: {new Date(item.clientTimestamp).toLocaleString()} • Retries: {item.retryCount}
                  </div>
                  {item.lastError && <div className="text-[11px] text-red-300">{item.lastError}</div>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Server Synchronization History & Conflicts */}
        <div className="polar-panel p-4 space-y-3">
          <h3 className="text-sm font-semibold text-polar-ice">
            Server Synchronization History &amp; Conflict Resolution ({serverEvents.length})
          </h3>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {serverEvents.map((ev) => (
              <div key={ev.id} className="polar-card p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-polar-cyan">{ev.eventId}</span>
                  <StatusBadge status={ev.status} />
                </div>
                <div className="flex items-center justify-between text-polar-ice">
                  <span>{ev.station?.code} • {ev.source} • {ev.entityType}</span>
                  <span className="mono-num text-[11px] text-polar-frost">
                    {ev.syncedAt ? `Synced ${new Date(ev.syncedAt).toLocaleTimeString()}` : 'Pending'}
                  </span>
                </div>
                {ev.conflictNote && (
                  <div className="text-[11px] text-orange-300">{ev.conflictNote}</div>
                )}
                {ev.status === 'CONFLICT' && canManageSync && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => resolveConflict(ev.id, 'ACCEPT_CLIENT')}
                      className="px-2 py-1 rounded bg-polar-arctic/20 border border-polar-arctic/40 text-polar-cyan text-[11px]"
                    >
                      Accept Client Record
                    </button>
                    <button
                      onClick={() => resolveConflict(ev.id, 'KEEP_SERVER')}
                      className="px-2 py-1 rounded border border-polar-border text-polar-frost text-[11px]"
                    >
                      Keep Server State
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
