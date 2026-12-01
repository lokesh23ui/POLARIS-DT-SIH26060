import { beforeEach, describe, expect, it } from 'vitest';
import { OfflineQueuedError } from '../src/services/api';
import { generateDemoCsv, getDemoSessionUser, handleDemoRequest } from '../src/services/demoEngine';

const store: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => {
      store[k] = String(v);
    },
    removeItem: (k: string) => {
      delete store[k];
    },
    clear: () => {
      Object.keys(store).forEach((k) => delete store[k]);
    }
  };
}

describe('POLARIS-DT Frontend Services & Demo Engine', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('constructs OfflineQueuedError with eventId', () => {
    const err = new OfflineQueuedError('evt-123456');
    expect(err.name).toBe('OfflineQueuedError');
    expect(err.eventId).toBe('evt-123456');
    expect(err.message).toContain('evt-123456');
  });

  it('authenticates all 5 demo accounts and enforces RBAC permissions', async () => {
    const accounts = [
      { email: 'admin@ncpor-polaris.in', pass: 'Polaris#Admin26!Ops', role: 'Administrator' },
      { email: 'operations@ncpor-polaris.in', pass: 'Polaris#Ops26!Ctrl', role: 'Operations Manager' },
      { email: 'engineer@ncpor-polaris.in', pass: 'Polaris#Eng26!Maint', role: 'Station Engineer' },
      { email: 'logistics@ncpor-polaris.in', pass: 'Polaris#Log26!Supply', role: 'Logistics Manager' },
      { email: 'viewer@ncpor-polaris.in', pass: 'Polaris#View26!Read', role: 'Viewer' }
    ];

    for (const acc of accounts) {
      const res = await handleDemoRequest<{ token: string; user: { role: string } }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: acc.email, password: acc.pass })
      });
      expect(res.user.role).toBe(acc.role);
      expect(getDemoSessionUser()?.role).toBe(acc.role);
    }

    // Viewer RBAC enforcement
    await expect(
      handleDemoRequest('/api/simulator/inject-fault', {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', fault: 'FUEL_SHORTAGE' })
      })
    ).rejects.toThrow(/Forbidden/);

    await expect(
      handleDemoRequest('/api/auth/users')
    ).rejects.toThrow(/Access denied/);

    // Invalid credentials rejected
    await expect(
      handleDemoRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'admin@ncpor-polaris.in', password: 'WrongPassword' })
      })
    ).rejects.toThrow(/Invalid email or password/);
  });

  it('supports simulator fault injection, rule alerts, and CSV export in Demo Mode', async () => {
    await handleDemoRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'engineer@ncpor-polaris.in', password: 'Polaris#Eng26!Maint' })
    });

    await handleDemoRequest('/api/simulator/inject-fault', {
      method: 'POST',
      body: JSON.stringify({ stationCode: 'MAITRI', fault: 'FUEL_SHORTAGE' })
    });

    const alerts = await handleDemoRequest<Array<{ type: string }>>('/api/alerts');
    expect(alerts.some((a) => a.type === 'LOW_FUEL')).toBe(true);

    const csv = generateDemoCsv('energy', 'ALL');
    expect(csv).toContain('Station,Timestamp,GeneratorStatus');
  });
});
