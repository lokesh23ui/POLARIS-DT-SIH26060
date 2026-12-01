import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { API_BASE, BACKEND_AVAILABLE, IS_DEMO_MODE, apiFetch, onOfflineQueueChange, setApiConnectivityMode } from '../services/api';
import { getDemoSessionUser, handleDemoRequest, stepDemoSimulation } from '../services/demoEngine';
import {
  getQueuedEvents,
  getSyncMeta,
  removeQueueEvent,
  setSyncMeta,
  updateQueueEvent
} from '../services/offlineDb';
import type {
  Alert,
  AuthUser,
  ConnectivityMode,
  SimulatorState,
  StationFilter,
  StationOverview
} from '../types';

interface AppContextValue {
  user: AuthUser | null;
  token: string | null;
  authLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
  selectedStation: StationFilter;
  setSelectedStation: (s: StationFilter) => void;
  connectivityMode: ConnectivityMode;
  setConnectivityMode: (mode: ConnectivityMode) => Promise<void>;
  browserOnline: boolean;
  queuedCount: number;
  lastSyncAt: string | null;
  syncing: boolean;
  syncNow: () => Promise<{ synced: number; conflicts: number; failed: number }>;
  stations: StationOverview[];
  alerts: Alert[];
  simulatorState: SimulatorState | null;
  refreshCoreData: () => Promise<void>;
  toast: { message: string; tone: 'info' | 'warn' | 'error' } | null;
  showToast: (message: string, tone?: 'info' | 'warn' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('polaris_token'));
  const [authLoading, setAuthLoading] = useState(true);

  const [selectedStation, setSelectedStation] = useState<StationFilter>('ALL');
  const [connectivityMode, setConnectivityModeState] = useState<ConnectivityMode>('NORMAL');
  const [browserOnline, setBrowserOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [queuedCount, setQueuedCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [stations, setStations] = useState<StationOverview[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [simulatorState, setSimulatorState] = useState<SimulatorState | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'warn' | 'error' } | null>(null);

  const socketRef = useRef<Socket | null>(null);

  const showToast = useCallback((message: string, tone: 'info' | 'warn' | 'error' = 'info') => {
    setToast({ message, tone });
    setTimeout(() => setToast(null), 4500);
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const items = await getQueuedEvents();
    setQueuedCount(items.length);
  }, []);

  useEffect(() => {
    onOfflineQueueChange(() => {
      void refreshQueueCount();
    });
    void refreshQueueCount();
    void getSyncMeta('lastSyncAt').then((ts) => {
      if (ts) setLastSyncAt(ts);
    });
  }, [refreshQueueCount]);

  const refreshCoreData = useCallback(async () => {
    if (!localStorage.getItem('polaris_token')) return;
    try {
      const [stationRes, alertRes] = await Promise.all([
        apiFetch<StationOverview[]>('/api/stations'),
        apiFetch<Alert[]>('/api/alerts')
      ]);
      setStations(stationRes);
      setAlerts(alertRes);
      if (connectivityMode !== 'OFFLINE' && browserOnline) {
        const nowIso = new Date().toISOString();
        setLastSyncAt(nowIso);
        await setSyncMeta('lastSyncAt', nowIso);
      }
      if (connectivityMode !== 'OFFLINE' && browserOnline) {
        const sim = await apiFetch<SimulatorState>('/api/simulator/state');
        setSimulatorState(sim);
      }
    } catch (err) {
      console.warn('[AppContext] Core refresh warning:', (err as Error).message);
    }
  }, [browserOnline, connectivityMode]);

  const syncNow = useCallback(async () => {
    const items = await getQueuedEvents();
    if (items.length === 0) {
      const nowIso = new Date().toISOString();
      setLastSyncAt(nowIso);
      await setSyncMeta('lastSyncAt', nowIso);
      return { synced: 0, conflicts: 0, failed: 0 };
    }

    setSyncing(true);
    let synced = 0;
    let conflicts = 0;
    let failed = 0;

    try {
      const res = await apiFetch<{
        syncedAt: string;
        results: Array<{ eventId: string; status: string; note?: string }>;
      }>('/api/sync/batch', {
        method: 'POST',
        allowOfflineQueue: false,
        body: JSON.stringify({
          events: items.map((i) => ({
            eventId: i.eventId,
            stationCode: i.stationCode,
            entityType: i.entityType,
            payload: i.payload,
            clientTimestamp: i.clientTimestamp,
            forceConflict: i.forceConflict
          }))
        })
      });

      for (const r of res.results) {
        if (r.status === 'SYNCED' || r.status === 'DUPLICATE_SKIPPED') {
          await removeQueueEvent(r.eventId);
          synced += 1;
        } else if (r.status === 'CONFLICT') {
          await removeQueueEvent(r.eventId);
          conflicts += 1;
        } else {
          failed += 1;
        }
      }

      setLastSyncAt(res.syncedAt);
      await setSyncMeta('lastSyncAt', res.syncedAt);
      await refreshQueueCount();
      await refreshCoreData();
      showToast(
        `Sync complete: ${synced} synced${conflicts ? `, ${conflicts} conflict(s)` : ''}.`,
        conflicts ? 'warn' : 'info'
      );
    } catch (err) {
      for (const item of items) {
        await updateQueueEvent({
          ...item,
          status: 'FAILED',
          retryCount: item.retryCount + 1,
          lastError: (err as Error).message
        });
      }
      failed = items.length;
      showToast(`Sync deferred (${(err as Error).message}). Will retry on reconnect.`, 'warn');
    } finally {
      setSyncing(false);
    }

    return { synced, conflicts, failed };
  }, [refreshCoreData, refreshQueueCount, showToast]);

  const setConnectivityMode = useCallback(
    async (mode: ConnectivityMode) => {
      const prevMode = connectivityMode;
      setConnectivityModeState(mode);
      setApiConnectivityMode(mode);
      await setSyncMeta('connectivityMode', mode);

      if (mode !== 'OFFLINE' && browserOnline) {
        try {
          await apiFetch('/api/sync/connectivity', {
            method: 'POST',
            allowOfflineQueue: false,
            body: JSON.stringify({ stationCode: 'MAITRI', mode })
          });
          await apiFetch('/api/sync/connectivity', {
            method: 'POST',
            allowOfflineQueue: false,
            body: JSON.stringify({ stationCode: 'BHARATI', mode })
          });
        } catch {
          // ignore if server unreachable
        }

        if (prevMode === 'OFFLINE' || mode === 'RECONNECTING') {
          setConnectivityModeState('RECONNECTING');
          await syncNow();
          setConnectivityModeState('NORMAL');
          setApiConnectivityMode('NORMAL');
          await setSyncMeta('connectivityMode', 'NORMAL');
        }
      } else if (mode === 'OFFLINE') {
        try {
          if (IS_DEMO_MODE) {
            await handleDemoRequest('/api/sync/connectivity', {
              method: 'POST',
              body: JSON.stringify({ stationCode: 'MAITRI', mode: 'OFFLINE' })
            });
          } else {
            await fetch(`${API_BASE}/api/sync/connectivity`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${localStorage.getItem('polaris_token') || ''}`
              },
              body: JSON.stringify({ stationCode: 'MAITRI', mode: 'OFFLINE' })
            });
          }
        } catch {
          // ignore
        }
        showToast('OFFLINE mode active. Using IndexedDB cache & queuing local updates.', 'warn');
      }
    },
    [browserOnline, connectivityMode, showToast, syncNow]
  );

  // Listen to browser online/offline events
  useEffect(() => {
    const onOnline = () => {
      setBrowserOnline(true);
      if (connectivityMode !== 'OFFLINE') {
        void syncNow();
      }
    };
    const onOffline = () => {
      setBrowserOnline(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [connectivityMode, syncNow]);

  // Verify stored token on boot
  useEffect(() => {
    const checkSession = async () => {
      if (IS_DEMO_MODE) {
        const demoUser = getDemoSessionUser();
        if (demoUser) {
          setUser(demoUser);
          if (!token) {
            const restoredToken = `demo-jwt-${demoUser.id}`;
            localStorage.setItem('polaris_token', restoredToken);
            setToken(restoredToken);
          }
        }
        setAuthLoading(false);
        return;
      }

      if (!token) {
        setAuthLoading(false);
        return;
      }
      try {
        const res = await apiFetch<{ user: AuthUser }>('/api/auth/me');
        setUser(res.user);
      } catch {
        localStorage.removeItem('polaris_token');
        setToken(null);
        setUser(null);
      } finally {
        setAuthLoading(false);
      }
    };
    void checkSession();
  }, [token]);

  // Core data & WebSocket (or Demo live simulation loop)
  useEffect(() => {
    if (!user) return;
    void refreshCoreData();

    if (IS_DEMO_MODE) {
      const speed = simulatorState?.speedMultiplier || 1;
      const ms = Math.max(1200, Math.round(5000 / speed));
      const timer = setInterval(() => {
        if (currentModeRef.current !== 'OFFLINE' && simRunningRef.current) {
          stepDemoSimulation();
          void refreshCoreData();
        }
      }, ms);
      return () => clearInterval(timer);
    }

    const wsUrl = (import.meta.env.VITE_WS_URL || API_BASE).trim();
    if (!BACKEND_AVAILABLE || !wsUrl) return;
    const socket = io(wsUrl, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('telemetry:update', () => {
      if (currentModeRef.current !== 'OFFLINE') {
        void refreshCoreData();
      }
    });

    socket.on('alert:new', () => {
      if (currentModeRef.current !== 'OFFLINE') {
        void refreshCoreData();
      }
    });

    socket.on('simulator:state', (state: SimulatorState) => {
      if (currentModeRef.current !== 'OFFLINE') {
        setSimulatorState(state);
      }
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, refreshCoreData, simulatorState?.speedMultiplier]);

  const currentModeRef = useRef<ConnectivityMode>(connectivityMode);
  const simRunningRef = useRef<boolean>(true);
  useEffect(() => {
    currentModeRef.current = connectivityMode;
  }, [connectivityMode]);
  useEffect(() => {
    simRunningRef.current = simulatorState?.running ?? true;
  }, [simulatorState?.running]);

  const login = async (email: string, password: string): Promise<AuthUser> => {
    const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      allowOfflineQueue: false,
      body: JSON.stringify({ email, password })
    });
    localStorage.setItem('polaris_token', res.token);
    setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', allowOfflineQueue: false });
    } catch {
      // ignore
    }
    localStorage.removeItem('polaris_token');
    setToken(null);
    setUser(null);
  };

  const hasPermission = (perm: string) => {
    if (!user) return false;
    return user.role === 'Administrator' || user.permissions.includes('*') || user.permissions.includes(perm);
  };

  return (
    <AppContext.Provider
      value={{
        user,
        token,
        authLoading,
        login,
        logout,
        hasPermission,
        selectedStation,
        setSelectedStation,
        connectivityMode,
        setConnectivityMode,
        browserOnline,
        queuedCount,
        lastSyncAt,
        syncing,
        syncNow,
        stations,
        alerts,
        simulatorState,
        refreshCoreData,
        toast,
        showToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
