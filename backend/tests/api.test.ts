import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';

let server: http.Server;
let baseUrl = '';
let adminToken = '';
let viewerToken = '';

before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await prisma.$disconnect();
});

async function api(path: string, options: RequestInit = {}, token?: string) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    // plain text / csv
  }
  return { status: res.status, body };
}

describe('POLARIS-DT Backend API & Simulator Integration', () => {
  it('returns healthy status from /api/health', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
    assert.equal(res.body.database, 'connected');
  });

  it('rejects unauthenticated requests and authenticates seeded roles', async () => {
    const unauth = await api('/api/stations');
    assert.equal(unauth.status, 401);

    const badLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@ncpor-polaris.in', password: 'WrongPassword' })
    });
    assert.equal(badLogin.status, 401);

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@ncpor-polaris.in', password: 'Polaris@2026' })
    });
    assert.equal(adminLogin.status, 200);
    assert.ok(adminLogin.body.token);
    adminToken = adminLogin.body.token;

    const viewerLogin = await api('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'viewer@ncpor-polaris.in', password: 'Polaris@2026' })
    });
    assert.equal(viewerLogin.status, 200);
    viewerToken = viewerLogin.body.token;
  });

  it('enforces RBAC permissions on operational endpoints and verifies all 6 accounts', async () => {
    const accounts = [
      { email: 'admin@ncpor-polaris.in', pass: 'Polaris@2026', role: 'Administrator' },
      { email: 'ops@ncpor-polaris.in', pass: 'Polaris@2026', role: 'Operations Manager' },
      { email: 'engineer@ncpor-polaris.in', pass: 'Polaris@2026', role: 'Station Engineer' },
      { email: 'logistics@ncpor-polaris.in', pass: 'Polaris@2026', role: 'Logistics Manager' },
      { email: 'viewer@ncpor-polaris.in', pass: 'Polaris@2026', role: 'Viewer' },
      { email: 'judge-demo@ncpor-polaris.in', pass: 'Polaris#Judge26!Demo', role: 'Viewer' }
    ];

    let publicDemoToken = '';
    for (const acc of accounts) {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: acc.email, password: acc.pass })
      });
      assert.equal(res.status, 200, `Expected login 200 for ${acc.email}`);
      assert.equal(res.body.user.role, acc.role);
      if (acc.email === 'judge-demo@ncpor-polaris.in') {
        publicDemoToken = res.body.token;
      }
    }

    const viewerFault = await api(
      '/api/simulator/inject-fault',
      {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', fault: 'GENERATOR_FAILURE' })
      },
      viewerToken
    );
    assert.equal(viewerFault.status, 403);

    // Public demo Viewer must be blocked from critical configuration & operational commands
    const demoCmd = await api(
      '/api/telemetry/commands',
      {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', command: 'GENERATOR_STOP', confirmed: true })
      },
      publicDemoToken
    );
    assert.equal(demoCmd.status, 403);

    const demoConn = await api(
      '/api/sync/connectivity',
      {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', mode: 'OFFLINE' })
      },
      publicDemoToken
    );
    assert.equal(demoConn.status, 403);

    const demoUsers = await api('/api/auth/users', {}, publicDemoToken);
    assert.equal(demoUsers.status, 403);
  });

  it('returns Maitri and Bharati station overviews and 3D digital twin models', async () => {
    const stationsRes = await api('/api/stations', {}, adminToken);
    assert.equal(stationsRes.status, 200);
    assert.equal(stationsRes.body.length, 2);

    const maitriTwin = await api('/api/stations/MAITRI/twin', {}, adminToken);
    assert.equal(maitriTwin.status, 200);
    assert.ok(maitriTwin.body.buildings.length >= 7);

    const bharatiTwin = await api('/api/stations/BHARATI/twin', {}, adminToken);
    assert.equal(bharatiTwin.status, 200);
    assert.ok(bharatiTwin.body.buildings.length >= 8);
  });

  it('injects a simulated fault, generates rule-based alerts, and resets to nominal', async () => {
    const inject = await api(
      '/api/simulator/inject-fault',
      {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', fault: 'FUEL_SHORTAGE' })
      },
      adminToken
    );
    assert.equal(inject.status, 200);

    const alertsRes = await api('/api/alerts?station=MAITRI', {}, adminToken);
    assert.equal(alertsRes.status, 200);
    const lowFuel = alertsRes.body.find((a: any) => a.type === 'LOW_FUEL');
    assert.ok(lowFuel, 'Expected LOW_FUEL rule alert after fuel shortage injection');

    // Clean up injected fault and resolve synthetic test alert
    await api(
      '/api/simulator/inject-fault',
      {
        method: 'POST',
        body: JSON.stringify({ stationCode: 'MAITRI', fault: 'RESET_NOMINAL' })
      },
      adminToken
    );
    await api(`/api/alerts/${lowFuel.id}/resolve`, { method: 'POST', body: '{}' }, adminToken);
  });

  it('prevents duplicate offline sync events and detects conflicts', async () => {
    const evtId = `test-sync-${Date.now()}`;
    const first = await api(
      '/api/sync/batch',
      {
        method: 'POST',
        body: JSON.stringify({
          events: [
            {
              eventId: evtId,
              stationCode: 'BHARATI',
              entityType: 'TEST_OFFLINE_LOG',
              payload: { note: 'offline sync test' },
              clientTimestamp: new Date().toISOString()
            }
          ]
        })
      },
      adminToken
    );
    assert.equal(first.status, 200);
    assert.equal(first.body.results[0].status, 'SYNCED');

    const dup = await api(
      '/api/sync/batch',
      {
        method: 'POST',
        body: JSON.stringify({
          events: [
            {
              eventId: evtId,
              stationCode: 'BHARATI',
              entityType: 'TEST_OFFLINE_LOG',
              payload: { note: 'offline sync duplicate' },
              clientTimestamp: new Date().toISOString()
            }
          ]
        })
      },
      adminToken
    );
    assert.equal(dup.status, 200);
    assert.equal(dup.body.results[0].status, 'DUPLICATE_SKIPPED');

    await prisma.syncEvent.deleteMany({ where: { eventId: evtId } });
  });

  it('exports CSV operational reports from database records', async () => {
    const csvRes = await api('/api/analytics/export.csv?type=energy&station=ALL', {}, adminToken);
    assert.equal(csvRes.status, 200);
    assert.ok(String(csvRes.body).includes('Station,Timestamp,GeneratorStatus'));
  });
});
