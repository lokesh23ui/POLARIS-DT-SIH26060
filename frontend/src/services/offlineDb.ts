import { openDB, IDBPDatabase } from 'idb';
import type { ConnectivityMode, StationCode } from '../types';

export interface OfflineQueueItem {
  eventId: string;
  stationCode: StationCode;
  entityType: string;
  payload: Record<string, unknown>;
  clientTimestamp: string;
  status: 'QUEUED' | 'FAILED';
  retryCount: number;
  lastError?: string;
  forceConflict?: boolean;
}

const DB_NAME = 'polaris-dt-offline-db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('snapshots')) {
          db.createObjectStore('snapshots', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('queue')) {
          db.createObjectStore('queue', { keyPath: 'eventId' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      }
    });
  }
  return dbPromise;
}

export async function cacheSnapshot<T>(key: string, data: T): Promise<void> {
  try {
    const db = await getDb();
    await db.put('snapshots', { key, data, cachedAt: new Date().toISOString() });
  } catch {
    // Ignore IndexedDB quota/private-mode fallback errors
  }
}

export async function getCachedSnapshot<T>(key: string): Promise<{ data: T; cachedAt: string } | null> {
  try {
    const db = await getDb();
    const record = await db.get('snapshots', key);
    return record ? { data: record.data as T, cachedAt: record.cachedAt } : null;
  } catch {
    return null;
  }
}

export async function enqueueOfflineEvent(item: OfflineQueueItem): Promise<void> {
  const db = await getDb();
  await db.put('queue', item);
}

export async function getQueuedEvents(): Promise<OfflineQueueItem[]> {
  try {
    const db = await getDb();
    return await db.getAll('queue');
  } catch {
    return [];
  }
}

export async function removeQueueEvent(eventId: string): Promise<void> {
  const db = await getDb();
  await db.delete('queue', eventId);
}

export async function updateQueueEvent(item: OfflineQueueItem): Promise<void> {
  const db = await getDb();
  await db.put('queue', item);
}

export async function setSyncMeta(key: string, value: string): Promise<void> {
  try {
    const db = await getDb();
    await db.put('meta', { key, value });
  } catch {
    // ignore
  }
}

export async function getSyncMeta(key: string): Promise<string | null> {
  try {
    const db = await getDb();
    const res = await db.get('meta', key);
    return res?.value ?? null;
  } catch {
    return null;
  }
}

export async function getConnectivityPref(): Promise<ConnectivityMode> {
  const val = await getSyncMeta('connectivityMode');
  if (val === 'LIMITED' || val === 'HIGH_LATENCY' || val === 'OFFLINE' || val === 'RECONNECTING') {
    return val;
  }
  return 'NORMAL';
}
