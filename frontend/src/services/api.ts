import { cacheSnapshot, enqueueOfflineEvent, getCachedSnapshot } from './offlineDb';
import type { ConnectivityMode, StationCode } from '../types';

const configuredApiUrl = (import.meta.env.VITE_API_URL || '').trim();
const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

export const BACKEND_AVAILABLE = Boolean(configuredApiUrl) || isLocalHost;
export const API_BASE = configuredApiUrl || (isLocalHost ? 'http://localhost:4000' : '');

let currentConnectivityMode: ConnectivityMode = 'NORMAL';
let queueChangeListener: (() => void) | null = null;

export function setApiConnectivityMode(mode: ConnectivityMode) {
  currentConnectivityMode = mode;
}

export function onOfflineQueueChange(cb: () => void) {
  queueChangeListener = cb;
}

export function getAuthToken(): string | null {
  return localStorage.getItem('polaris_token');
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & {
    offlineStation?: StationCode;
    offlineEntityType?: string;
    allowOfflineQueue?: boolean;
  } = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const isBrowserOffline = typeof navigator !== 'undefined' && !navigator.onLine;
  const isOffline = currentConnectivityMode === 'OFFLINE' || isBrowserOffline;

  if (currentConnectivityMode === 'HIGH_LATENCY') {
    await sleep(950);
  } else if (currentConnectivityMode === 'LIMITED') {
    await sleep(420);
  }

  // Offline handling for GET requests: return IndexedDB cached snapshot
  if (isOffline && method === 'GET') {
    const cached = await getCachedSnapshot<T>(path);
    if (cached) {
      return cached.data;
    }
    throw new Error(`Offline: no cached data available for ${path}`);
  }

  // Offline handling for mutations: store-and-forward queue in IndexedDB
  if (isOffline && method !== 'GET' && options.allowOfflineQueue !== false) {
    const eventId = `cli-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const bodyObj = options.body ? JSON.parse(String(options.body)) : {};
    await enqueueOfflineEvent({
      eventId,
      stationCode: options.offlineStation || 'MAITRI',
      entityType: options.offlineEntityType || `${method}:${path}`,
      payload: bodyObj,
      clientTimestamp: new Date().toISOString(),
      status: 'QUEUED',
      retryCount: 0
    });
    queueChangeListener?.();
    throw new OfflineQueuedError(eventId);
  }

  const token = getAuthToken();
  if (!BACKEND_AVAILABLE) {
    if (method === 'GET') {
      const cached = await getCachedSnapshot<T>(path);
      if (cached) return cached.data;
    }
    throw new Error(
      'Backend API service unavailable: this Netlify deployment hosts the static PWA frontend only. Configure VITE_API_URL with a running POLARIS-DT Node.js backend to enable sign-in and live telemetry.'
    );
  }

  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers
    });
  } catch (networkErr) {
    if (method === 'GET') {
      const cached = await getCachedSnapshot<T>(path);
      if (cached) return cached.data;
    }
    throw networkErr;
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(errBody.error || `HTTP ${res.status}`);
  }

  const data = (await res.json()) as T;
  if (method === 'GET') {
    await cacheSnapshot(path, data);
  }
  return data;
}

export class OfflineQueuedError extends Error {
  eventId: string;
  constructor(eventId: string) {
    super(`Offline mode active: event ${eventId} queued in IndexedDB for sync on reconnect.`);
    this.name = 'OfflineQueuedError';
    this.eventId = eventId;
  }
}
