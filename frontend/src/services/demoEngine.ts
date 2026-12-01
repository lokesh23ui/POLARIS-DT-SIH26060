import {
  createInitialDemoState,
  DEMO_ROLES,
  DEMO_USERS,
  type DemoDatabaseState,
  type DemoUserRecord
} from './demoData';
import type {
  Alert,
  AuthUser,
  EnergyRecord,
  EnvironmentalRecord,
  ResupplyRequest,
  StationCode,
  WorkOrder
} from '../types';

const STATE_KEY = 'polaris_demo_state_v1';
const SESSION_KEY = 'polaris_demo_session_v1';

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  throw new Error('WebCrypto SHA-256 unavailable');
}

function loadState(): DemoDatabaseState {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (raw) return JSON.parse(raw) as DemoDatabaseState;
  } catch {
    // reset corrupted local demo state
  }
  const initial = createInitialDemoState();
  saveState(initial);
  return initial;
}

function saveState(state: DemoDatabaseState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getDemoSessionUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user: AuthUser; expiresAt: number };
    if (Date.now() > parsed.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed.user;
  } catch {
    return null;
  }
}

function requireSessionUser(): AuthUser {
  const user = getDemoSessionUser();
  if (!user) throw new Error('Authentication required');
  return user;
}

function assertRole(user: AuthUser, allowedRoles: string[]): void {
  if (!allowedRoles.includes(user.role)) {
    throw new Error(`Access denied (403). Required role: ${allowedRoles.join(' or ')}`);
  }
}

function assertPerm(user: AuthUser, perm: string): void {
  if (user.role === 'Administrator' || user.permissions.includes('*') || user.permissions.includes(perm)) {
    return;
  }
  throw new Error(`Forbidden (403): Insufficient permissions (${perm} required for ${user.role})`);
}

function addAudit(state: DemoDatabaseState, user: AuthUser, action: string, resource: string, details: string) {
  state.auditLogs.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    userEmail: user.email,
    role: user.role,
    action,
    resource,
    details,
    createdAt: new Date().toISOString()
  });
  state.auditLogs = state.auditLogs.slice(0, 120);
}

function toAuthUser(u: DemoUserRecord): AuthUser {
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    role: u.role,
    permissions: u.permissions,
    stationScope: u.stationScope
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function jitter(base: number, span: number, min: number, max: number): number {
  return Number(clamp(base + (Math.random() - 0.5) * 2 * span, min, max).toFixed(2));
}

function upsertAlert(state: DemoDatabaseState, candidate: Omit<Alert, 'id' | 'alertCode' | 'status' | 'createdAt'>) {
  const existing = state.alerts.find(
    (a) =>
      a.stationId === candidate.stationId &&
      a.type === candidate.type &&
      (a.sensor?.sensorCode ?? null) === (candidate.sensor?.sensorCode ?? null) &&
      (a.status === 'ACTIVE' || a.status === 'ACKNOWLEDGED')
  );
  if (existing) {
    existing.currentValue = candidate.currentValue;
    existing.severity = candidate.severity;
    existing.description = candidate.description;
    return;
  }
  state.alerts.unshift({
    ...candidate,
    id: `alt-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
    alertCode: `ALT-${Date.now().toString(36).toUpperCase().slice(-5)}`,
    status: 'ACTIVE',
    createdAt: new Date().toISOString()
  });
}

function evaluateAlertsForStation(state: DemoDatabaseState, stationCode: StationCode): void {
  const station = state.stations.find((s) => s.code === stationCode);
  if (!station) return;

  const latestEnergy = [...state.energyRecords].reverse().find((r) => r.stationId === station.id);
  const sensors = state.sensors.filter((s) => s.stationId === station.id);
  const buildings = state.buildings.filter((b) => b.stationId === station.id);

  if (latestEnergy) {
    if (latestEnergy.generatorStatus === 'FAULT' || latestEnergy.generatorStatus === 'OFFLINE') {
      upsertAlert(state, {
        stationId: station.id,
        station: { code: station.code, name: station.name },
        type: 'CRITICAL_POWER_FAILURE',
        severity: 'CRITICAL',
        title: `${station.code}: Primary Generator ${latestEnergy.generatorStatus}`,
        description: `Simulated generator reports ${latestEnergy.generatorStatus}; load (${latestEnergy.powerLoadKw} kW) on ESS reserve (${latestEnergy.batterySocPct}%).`,
        currentValue: `${latestEnergy.generatorStatus} (${latestEnergy.powerGenKw} kW)`,
        thresholdValue: 'RUNNING (> 25 kW)',
        recommendedAction: 'Switch to standby generator immediately and inspect fuel feed.'
      });
    }
    if (latestEnergy.fuelLevelPct <= 28) {
      const crit = latestEnergy.fuelLevelPct <= 18;
      upsertAlert(state, {
        stationId: station.id,
        station: { code: station.code, name: station.name },
        type: 'LOW_FUEL',
        severity: crit ? 'CRITICAL' : 'WARNING',
        title: `${station.code}: Polar Fuel Reserve ${crit ? 'Critically Low' : 'Low'}`,
        description: `Fuel reserve dropped to ${latestEnergy.fuelLevelPct.toFixed(1)}%.`,
        currentValue: `${latestEnergy.fuelLevelPct.toFixed(1)}%`,
        thresholdValue: crit ? '> 18%' : '> 28%',
        recommendedAction: 'Verify bulk tank transfer manifold and shed non-essential thermal loads.'
      });
    }
    if (latestEnergy.powerGenKw > 0 && latestEnergy.powerLoadKw > latestEnergy.powerGenKw * 0.94) {
      upsertAlert(state, {
        stationId: station.id,
        station: { code: station.code, name: station.name },
        type: 'ABNORMAL_POWER_CONSUMPTION',
        severity: latestEnergy.powerLoadKw >= latestEnergy.powerGenKw ? 'CRITICAL' : 'WARNING',
        title: `${station.code}: High Electrical Load Ratio`,
        description: `Demand (${latestEnergy.powerLoadKw.toFixed(1)} kW) approaching output (${latestEnergy.powerGenKw.toFixed(1)} kW).`,
        currentValue: `${latestEnergy.powerLoadKw.toFixed(1)} kW`,
        thresholdValue: `<= ${(latestEnergy.powerGenKw * 0.94).toFixed(1)} kW`,
        recommendedAction: 'Shed non-critical lab loads and synchronize standby generator.'
      });
    }
  }

  for (const sen of sensors) {
    if (!sen.isOnline) {
      upsertAlert(state, {
        stationId: station.id,
        station: { code: station.code, name: station.name },
        sensor: { sensorCode: sen.sensorCode, name: sen.name },
        type: 'SENSOR_MALFUNCTION',
        severity: 'WARNING',
        title: `${station.code}: Sensor Disconnected (${sen.name})`,
        description: `Edge node lost simulated heartbeat from ${sen.sensorCode}.`,
        currentValue: 'OFFLINE',
        thresholdValue: 'ONLINE',
        recommendedAction: 'Check edge gateway busbar and thermal cable jacket.'
      });
      continue;
    }

    const crit = sen.lastValue < sen.minThreshold || sen.lastValue > sen.maxThreshold;
    const warn = sen.lastValue < sen.warningLow || sen.lastValue > sen.warningHigh;
    if (crit || warn) {
      const type =
        sen.type === 'WATER_PRESSURE'
          ? 'WATER_PUMP_MALFUNCTION'
          : sen.type === 'INDOOR_TEMP' || sen.type === 'OUTDOOR_TEMP'
          ? 'TEMPERATURE_EXCURSION'
          : sen.type === 'FUEL_LEVEL'
          ? 'LOW_FUEL'
          : 'EQUIPMENT_FAULT';
      upsertAlert(state, {
        stationId: station.id,
        station: { code: station.code, name: station.name },
        sensor: { sensorCode: sen.sensorCode, name: sen.name },
        type,
        severity: crit ? 'CRITICAL' : 'WARNING',
        title: `${station.code}: ${sen.name} ${crit ? 'Critical Excursion' : 'Warning'}`,
        description: `Simulated sensor ${sen.sensorCode} reported ${sen.lastValue} ${sen.unit}.`,
        currentValue: `${sen.lastValue} ${sen.unit}`,
        thresholdValue: crit
          ? `${sen.minThreshold} to ${sen.maxThreshold} ${sen.unit}`
          : `${sen.warningLow} to ${sen.warningHigh} ${sen.unit}`,
        recommendedAction: 'Inspect linked infrastructure zone and verify backup systems.'
      });
    }
  }

  const activeAlerts = state.alerts.filter(
    (a) => a.stationId === station.id && (a.status === 'ACTIVE' || a.status === 'ACKNOWLEDGED')
  );

  for (const b of buildings) {
    const bSensors = sensors.filter((s) => s.buildingId === b.id);
    const bSensorCodes = new Set(bSensors.map((s) => s.sensorCode));
    const bAlerts = activeAlerts.filter((a) => a.sensor && bSensorCodes.has(a.sensor.sensorCode));
    const hasCrit = bAlerts.some((a) => a.severity === 'CRITICAL');
    const hasWarn = bAlerts.some((a) => a.severity === 'WARNING');
    b.status = hasCrit ? 'CRITICAL' : hasWarn ? 'WARNING' : 'NOMINAL';
    b.healthScore = Math.max(40, 96 - bAlerts.length * 14);
  }

  station.activeAlertCount = activeAlerts.length;
  station.inventoryWarningCount = state.inventory.filter(
    (i) => i.stationId === station.id && i.status !== 'NORMAL'
  ).length;
  station.avgInfraHealth = Number(
    (buildings.reduce((acc, b) => acc + b.healthScore, 0) / Math.max(1, buildings.length)).toFixed(1)
  );
  const stAssets = state.assets.filter((a) => a.stationId === station.id);
  station.avgAssetHealth = Number(
    (stAssets.reduce((acc, a) => acc + a.healthScore, 0) / Math.max(1, stAssets.length)).toFixed(1)
  );
  station.status =
    station.connectivity === 'OFFLINE'
      ? 'OFFLINE'
      : activeAlerts.some((a) => a.severity === 'CRITICAL')
      ? 'ALERT'
      : activeAlerts.some((a) => a.severity === 'WARNING')
      ? 'DEGRADED'
      : 'OPERATIONAL';
}

export function stepDemoSimulation(targetStation?: StationCode): DemoDatabaseState {
  const state = loadState();
  const codes: StationCode[] = targetStation ? [targetStation] : ['MAITRI', 'BHARATI'];
  if (!targetStation) state.simulator.tickCount += 1;

  for (const code of codes) {
    const station = state.stations.find((s) => s.code === code);
    if (!station) continue;
    const profile = state.simulator.profiles[code];
    const isMaitri = code === 'MAITRI';
    const prevE = [...state.energyRecords].reverse().find((r) => r.stationId === station.id);
    const prevEnv = [...state.envRecords].reverse().find((r) => r.stationId === station.id);

    const hasGenFault = profile.activeFaults.includes('GENERATOR_FAILURE') || !profile.generatorRunning;
    const hasLoadSpike = profile.activeFaults.includes('POWER_LOAD_SPIKE');
    const hasFuelShortage = profile.activeFaults.includes('FUEL_SHORTAGE');
    const hasTempExc = profile.activeFaults.includes('TEMP_EXCURSION');
    const hasWaterFault = profile.activeFaults.includes('WATER_PUMP_FAILURE');
    const hasSensorDrop = profile.activeFaults.includes('SENSOR_DISCONNECT');

    const ratedGen = isMaitri ? 88 : 126;
    const baseLoad = isMaitri ? 68 : 102;
    const powerGenKw = hasGenFault ? 0 : jitter(prevE?.powerGenKw ?? ratedGen, 2.5, ratedGen - 12, ratedGen + 14);
    const powerLoadKw = hasLoadSpike
      ? jitter(isMaitri ? 114 : 162, 3.0, isMaitri ? 105 : 152, isMaitri ? 124 : 175)
      : jitter(prevE?.powerLoadKw ?? baseLoad, 2.2, baseLoad - 12, baseLoad + 12);
    const fuelLevelPct = hasFuelShortage
      ? 14.5
      : Math.max(10, Number(((prevE?.fuelLevelPct ?? 75) - (hasGenFault ? 0 : 0.02)).toFixed(2)));
    const batterySocPct = hasGenFault
      ? Math.max(18, Number(((prevE?.batterySocPct ?? 88) - 2.0).toFixed(1)))
      : jitter(prevE?.batterySocPct ?? 90, 0.8, 70, 99);
    const voltageV = hasGenFault ? 388 : jitter(415, 1.5, 405, 424);

    const energyRec: EnergyRecord = {
      id: `eng-${code}-${Date.now()}`,
      stationId: station.id,
      station: { code, name: station.name },
      generatorStatus: hasGenFault ? 'FAULT' : 'RUNNING',
      powerGenKw,
      powerLoadKw,
      fuelLevelPct,
      fuelFlowLph: hasGenFault ? 0 : Number((powerGenKw * 0.21).toFixed(1)),
      batterySocPct,
      voltageV,
      currentA: Number(((powerLoadKw * 1000) / (voltageV * 1.732)).toFixed(1)),
      efficiencyPct: hasGenFault ? 0 : jitter(isMaitri ? 85 : 88, 1.2, 72, 95),
      isSimulated: true,
      recordedAt: new Date().toISOString()
    };

    const indoorTempC = hasTempExc ? jitter(11.5, 0.6, 8, 13.5) : jitter(prevEnv?.indoorTempC ?? 21.6, 0.3, 18.5, 24.5);
    const outdoorTempC = hasTempExc ? jitter(-46.5, 0.8, -52, -43) : jitter(prevEnv?.outdoorTempC ?? -13, 0.7, -34, 2);
    const humidityPct = jitter(prevEnv?.humidityPct ?? 40, 1.2, 25, 62);
    const pressureHpa = jitter(prevEnv?.pressureHpa ?? 988, 0.8, 950, 1025);
    const windSpeedMs = jitter(prevEnv?.windSpeedMs ?? 13.5, 1.5, 2, 34);
    const waterPressureBar = hasWaterFault ? jitter(0.8, 0.2, 0.3, 1.3) : jitter(prevEnv?.waterPressureBar ?? 3.8, 0.15, 2.7, 4.9);

    const envRec: EnvironmentalRecord = {
      id: `env-${code}-${Date.now()}`,
      stationId: station.id,
      station: { code, name: station.name },
      indoorTempC,
      outdoorTempC,
      humidityPct,
      pressureHpa,
      windSpeedMs,
      windDirDeg: Math.round(jitter(prevEnv?.windDirDeg ?? 130, 8, 0, 359)),
      snowfallMm: windSpeedMs > 18 ? jitter(1.8, 0.7, 0.2, 4.5) : 0,
      waterTempC: jitter(prevEnv?.waterTempC ?? 5.0, 0.2, 2, 9),
      waterPh: jitter(prevEnv?.waterPh ?? 7.3, 0.05, 6.8, 7.9),
      waterPressureBar,
      isSimulated: true,
      recordedAt: new Date().toISOString()
    };

    state.energyRecords.push(energyRec);
    state.envRecords.push(envRec);
    if (state.energyRecords.length > 80) state.energyRecords.shift();
    if (state.envRecords.length > 80) state.envRecords.shift();

    const typeMap: Record<string, number> = {
      INDOOR_TEMP: indoorTempC,
      OUTDOOR_TEMP: outdoorTempC,
      HUMIDITY: humidityPct,
      PRESSURE: pressureHpa,
      WIND_SPEED: windSpeedMs,
      POWER_GEN: powerGenKw,
      POWER_LOAD: powerLoadKw,
      FUEL_LEVEL: fuelLevelPct,
      WATER_PRESSURE: waterPressureBar
    };

    for (const sen of state.sensors.filter((s) => s.stationId === station.id)) {
      const ov = profile.overrides[sen.sensorCode];
      sen.lastValue = Number((ov !== undefined ? ov : typeMap[sen.type] ?? sen.lastValue).toFixed(2));
      sen.isOnline = !(hasSensorDrop && (sen.type === 'OUTDOOR_TEMP' || sen.type === 'WIND_SPEED'));
      sen.lastReadingAt = new Date().toISOString();
    }

    station.latestEnergy = energyRec;
    station.latestEnv = envRec;
    profile.lastTickAt = new Date().toISOString();
    if (profile.connectivityMode !== 'OFFLINE') {
      station.lastSyncAt = profile.lastTickAt;
      state.mqttPublished += 1;
      state.mqttReceived += 1;
    }

    evaluateAlertsForStation(state, code);
  }

  saveState(state);
  return state;
}

function computeStockStatus(qty: number, min: number, crit: number, expiry?: string | null): 'NORMAL' | 'LOW STOCK' | 'CRITICAL' | 'EXPIRED' {
  if (expiry && new Date(expiry).getTime() < Date.now()) return 'EXPIRED';
  if (qty <= crit) return 'CRITICAL';
  if (qty <= min) return 'LOW STOCK';
  return 'NORMAL';
}

export function generateDemoCsv(reportType: string, stationFilter: string): string {
  const state = loadState();
  const byStation = <T extends { station?: { code: string } }>(rows: T[]) =>
    stationFilter && stationFilter !== 'ALL' ? rows.filter((r) => r.station?.code === stationFilter) : rows;

  if (reportType === 'environment') {
    const rows = byStation(state.envRecords);
    return (
      'Station,Timestamp,IndoorTemp_C,OutdoorTemp_C,Humidity_pct,Pressure_hPa,WindSpeed_ms,WaterPressure_bar,Simulated\n' +
      rows
        .map(
          (r) =>
            `${r.station?.code},${r.recordedAt},${r.indoorTempC},${r.outdoorTempC},${r.humidityPct},${r.pressureHpa},${r.windSpeedMs},${r.waterPressureBar},true`
        )
        .join('\n')
    );
  }
  if (reportType === 'inventory') {
    const rows = byStation(state.inventory);
    return (
      'Station,SKU,Name,Category,Quantity,Unit,Status,Location\n' +
      rows.map((r) => `${r.station?.code},${r.sku},"${r.name}",${r.category},${r.quantity},${r.unit},${r.status},"${r.storageLocation}"`).join('\n')
    );
  }
  if (reportType === 'alerts') {
    const rows = byStation(state.alerts);
    return (
      'AlertCode,Station,Severity,Type,Status,Title,CurrentValue,CreatedAt\n' +
      rows.map((r) => `${r.alertCode},${r.station?.code},${r.severity},${r.type},${r.status},"${r.title}",${r.currentValue},${r.createdAt}`).join('\n')
    );
  }
  const rows = byStation(state.energyRecords);
  return (
    'Station,Timestamp,GeneratorStatus,PowerGen_kW,PowerLoad_kW,FuelLevel_pct,BatterySOC_pct,Voltage_V,Simulated\n' +
    rows
      .map(
        (r) =>
          `${r.station?.code},${r.recordedAt},${r.generatorStatus},${r.powerGenKw},${r.powerLoadKw},${r.fuelLevelPct},${r.batterySocPct},${r.voltageV},true`
      )
      .join('\n')
  );
}

export async function handleDemoRequest<T>(pathWithQuery: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const [rawPath, queryStr] = pathWithQuery.split('?');
  const params = new URLSearchParams(queryStr || '');
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const state = loadState();

  // Auth endpoints
  if (rawPath === '/api/auth/login' && method === 'POST') {
    const email = String(body.email || '').toLowerCase().trim();
    const password = String(body.password || '');
    const userRec = DEMO_USERS.find((u) => u.email === email);
    const hash = await sha256Hex(password);
    if (!userRec || hash !== userRec.passwordSha256) {
      state.auditLogs.unshift({
        id: `aud-${Date.now()}`,
        userEmail: email || 'unknown',
        role: userRec?.role || 'UNKNOWN',
        action: 'DEMO_LOGIN_FAILED',
        resource: 'AUTH',
        details: 'Invalid demo email or password',
        createdAt: new Date().toISOString()
      });
      saveState(state);
      throw new Error('Invalid email or password');
    }

    const authUser = toAuthUser(userRec);
    const session = { user: authUser, expiresAt: Date.now() + 12 * 3600 * 1000 };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    const token = `demo-jwt-${authUser.id}-${Date.now()}`;
    localStorage.setItem('polaris_token', token);
    addAudit(state, authUser, 'DEMO_LOGIN_SUCCESS', 'AUTH', 'Authenticated in Frontend Demo Mode');
    saveState(state);
    return { token, user: authUser } as T;
  }

  if (rawPath === '/api/auth/me') {
    const user = requireSessionUser();
    return { user } as T;
  }

  if (rawPath === '/api/auth/logout' && method === 'POST') {
    const user = getDemoSessionUser();
    if (user) {
      addAudit(state, user, 'DEMO_LOGOUT', 'AUTH', 'Signed out of Demo Mode');
      saveState(state);
    }
    localStorage.removeItem(SESSION_KEY);
    return { message: 'Logged out' } as T;
  }

  const user = requireSessionUser();

  if (rawPath === '/api/auth/roles') {
    return DEMO_ROLES as T;
  }

  if (rawPath === '/api/auth/users') {
    assertRole(user, ['Administrator', 'Operations Manager']);
    return DEMO_USERS.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      stationScope: u.stationScope,
      isActive: u.isActive,
      role: { name: u.role }
    })) as T;
  }

  // Stations & Digital Twin
  if (rawPath === '/api/stations') {
    return state.stations as T;
  }

  const twinMatch = rawPath.match(/^\/api\/stations\/(MAITRI|BHARATI)\/twin$/i);
  if (twinMatch) {
    const code = twinMatch[1].toUpperCase() as StationCode;
    const station = state.stations.find((s) => s.code === code)!;
    const buildings = state.buildings
      .filter((b) => b.stationId === station.id)
      .map((b) => ({
        ...b,
        assets: state.assets.filter((a) => a.buildingId === b.id),
        sensors: state.sensors.filter((s) => s.buildingId === b.id),
        alerts: state.alerts.filter(
          (al) =>
            al.stationId === station.id &&
            al.status !== 'RESOLVED' &&
            al.sensor &&
            state.sensors.some((s) => s.buildingId === b.id && s.sensorCode === al.sensor?.sensorCode)
        )
      }));
    return {
      station,
      buildings,
      latestEnv: station.latestEnv,
      latestEnergy: station.latestEnergy
    } as T;
  }

  // Telemetry
  if (rawPath === '/api/telemetry/energy') {
    const st = params.get('station')?.toUpperCase();
    const limit = Number(params.get('limit') || 24);
    const list = st && st !== 'ALL' ? state.energyRecords.filter((r) => r.station?.code === st) : state.energyRecords;
    return list.slice(-limit) as T;
  }

  if (rawPath === '/api/telemetry/environment') {
    const st = params.get('station')?.toUpperCase();
    const limit = Number(params.get('limit') || 24);
    const list = st && st !== 'ALL' ? state.envRecords.filter((r) => r.station?.code === st) : state.envRecords;
    return list.slice(-limit) as T;
  }

  if (rawPath === '/api/telemetry/sensors') {
    const st = params.get('station')?.toUpperCase();
    const list = st && st !== 'ALL' ? state.sensors.filter((s) => s.station?.code === st) : state.sensors;
    return list as T;
  }

  const threshMatch = rawPath.match(/^\/api\/telemetry\/sensors\/([^/]+)\/thresholds$/);
  if (threshMatch && method === 'PATCH') {
    assertPerm(user, 'configure_thresholds');
    const sensor = state.sensors.find((s) => s.id === threshMatch[1]);
    if (!sensor) throw new Error('Sensor not found');
    Object.assign(sensor, body);
    evaluateAlertsForStation(state, sensor.station!.code);
    addAudit(state, user, 'UPDATE_SENSOR_THRESHOLDS', sensor.sensorCode, 'Updated demo thresholds');
    saveState(state);
    return sensor as T;
  }

  if (rawPath === '/api/telemetry/commands' && method === 'POST') {
    assertPerm(user, 'send_commands');
    const code = body.stationCode as StationCode;
    const profile = state.simulator.profiles[code];
    if (body.command === 'GENERATOR_STOP') {
      profile.generatorRunning = false;
      if (!profile.activeFaults.includes('GENERATOR_FAILURE')) profile.activeFaults.push('GENERATOR_FAILURE');
    } else if (body.command === 'GENERATOR_START') {
      profile.generatorRunning = true;
      profile.activeFaults = profile.activeFaults.filter((f) => f !== 'GENERATOR_FAILURE');
    } else if (body.command === 'LOAD_SHED_NONCRITICAL') {
      profile.activeFaults = [];
      profile.generatorRunning = true;
    }
    saveState(state);
    stepDemoSimulation(code);
    const updated = loadState();
    addAudit(updated, user, 'SIMULATED_REMOTE_COMMAND', code, `Dispatched ${body.command}`);
    saveState(updated);
    return { ok: true, simulated: true, message: `Simulated command ${body.command} executed at ${code}.` } as T;
  }

  // Assets & Work Orders
  if (rawPath === '/api/assets' && method === 'GET') {
    const st = params.get('station')?.toUpperCase();
    const cat = params.get('category');
    const q = params.get('search')?.toLowerCase();
    let list = state.assets;
    if (st && st !== 'ALL') list = list.filter((a) => a.station?.code === st);
    if (cat && cat !== 'ALL') list = list.filter((a) => a.category === cat);
    if (q) list = list.filter((a) => a.name.toLowerCase().includes(q) || a.assetCode.toLowerCase().includes(q) || a.location.toLowerCase().includes(q));
    return list as T;
  }

  const maintMatch = rawPath.match(/^\/api\/assets\/([^/]+)\/maintenance$/);
  if (maintMatch && method === 'POST') {
    assertPerm(user, 'manage_work_orders');
    const asset = state.assets.find((a) => a.id === maintMatch[1]);
    if (!asset) throw new Error('Asset not found');
    const rec = {
      id: `m-${Date.now()}`,
      assetId: asset.id,
      type: body.type,
      summary: body.summary,
      technician: body.technician,
      notes: body.notes,
      performedAt: new Date().toISOString()
    };
    asset.maintenanceRecs = [rec, ...(asset.maintenanceRecs || [])];
    asset.lastInspection = new Date().toISOString();
    asset.nextMaintenance = new Date(Date.now() + (body.nextMaintenanceDays || 30) * 86400000).toISOString();
    asset.healthScore = Math.min(99, asset.healthScore + 4);
    asset.status = 'OPERATIONAL';
    addAudit(state, user, 'LOG_MAINTENANCE', asset.assetCode, `${body.type}: ${body.summary}`);
    saveState(state);
    return rec as T;
  }

  if (rawPath === '/api/assets/work-orders' && method === 'GET') {
    const st = params.get('station')?.toUpperCase();
    return (st && st !== 'ALL' ? state.workOrders.filter((w) => w.station?.code === st) : state.workOrders) as T;
  }

  if (rawPath === '/api/assets/work-orders' && method === 'POST') {
    assertPerm(user, 'manage_work_orders');
    const station = state.stations.find((s) => s.code === body.stationCode)!;
    const asset = state.assets.find((a) => a.id === body.assetId);
    const wo: WorkOrder = {
      id: `wo-${Date.now()}`,
      woCode: `WO-${station.code.slice(0, 3)}-${Math.floor(200 + Math.random() * 799)}`,
      stationId: station.id,
      station: { code: station.code, name: station.name },
      assetId: body.assetId,
      asset: asset ? { assetCode: asset.assetCode, name: asset.name, category: asset.category } : undefined,
      title: body.title,
      description: body.description,
      priority: body.priority,
      status: 'OPEN',
      assignedTo: body.assignedTo,
      dueDate: new Date(body.dueDate).toISOString(),
      createdAt: new Date().toISOString()
    };
    state.workOrders.unshift(wo);
    addAudit(state, user, 'CREATE_WORK_ORDER', wo.woCode, wo.title);
    saveState(state);
    return wo as T;
  }

  const woMatch = rawPath.match(/^\/api\/assets\/work-orders\/([^/]+)$/);
  if (woMatch && method === 'PATCH') {
    assertPerm(user, 'manage_work_orders');
    const wo = state.workOrders.find((w) => w.id === woMatch[1]);
    if (!wo) throw new Error('Work order not found');
    wo.status = body.status;
    wo.completedAt = body.status === 'COMPLETED' ? new Date().toISOString() : null;
    addAudit(state, user, 'UPDATE_WORK_ORDER', wo.woCode, `Status -> ${body.status}`);
    saveState(state);
    return wo as T;
  }

  // Inventory
  if (rawPath === '/api/inventory' && method === 'GET') {
    const st = params.get('station')?.toUpperCase();
    const cat = params.get('category');
    let list = state.inventory;
    if (st && st !== 'ALL') list = list.filter((i) => i.station?.code === st);
    if (cat && cat !== 'ALL') list = list.filter((i) => i.category === cat);
    return list as T;
  }

  const txMatch = rawPath.match(/^\/api\/inventory\/([^/]+)\/transaction$/);
  if (txMatch && method === 'POST') {
    assertPerm(user, 'manage_inventory');
    const item = state.inventory.find((i) => i.id === txMatch[1]);
    if (!item) throw new Error('Inventory item not found');
    const qty = Number(body.quantity);
    if (body.type === 'IN') item.quantity += qty;
    else if (body.type === 'OUT') item.quantity = Math.max(0, item.quantity - qty);
    else item.quantity = qty;
    item.quantity = Number(item.quantity.toFixed(2));
    item.status = computeStockStatus(item.quantity, item.minThreshold, item.criticalThreshold, item.expiryDate);
    item.estimatedDaysRemaining = item.dailyConsumption > 0 ? Math.round(item.quantity / item.dailyConsumption) : 999;
    addAudit(state, user, 'INVENTORY_TRANSACTION', item.sku, `${body.type} ${qty} ${item.unit}`);
    saveState(state);
    return item as T;
  }

  if (rawPath === '/api/inventory/resupply' && method === 'GET') {
    return state.resupplyRequests as T;
  }

  if (rawPath === '/api/inventory/resupply' && method === 'POST') {
    assertPerm(user, 'create_resupply');
    const item = state.inventory.find((i) => i.id === body.itemId);
    if (!item) throw new Error('Item not found');
    const reqObj: ResupplyRequest = {
      id: `res-${Date.now()}`,
      requestCode: `RES-${item.station!.code.slice(0, 3)}-${Math.floor(1000 + Math.random() * 8999)}`,
      stationId: item.stationId,
      station: item.station,
      item: { sku: item.sku, name: item.name, unit: item.unit },
      requestedQty: body.requestedQty,
      priority: body.priority,
      status: 'PENDING',
      shipmentRef: `SHIP-POL-${Math.floor(100 + Math.random() * 899)}`,
      eta: new Date(Date.now() + 21 * 86400000).toISOString(),
      requestedBy: user.name,
      createdAt: new Date().toISOString()
    };
    state.resupplyRequests.unshift(reqObj);
    addAudit(state, user, 'CREATE_RESUPPLY_REQUEST', reqObj.requestCode, `${body.requestedQty} ${item.unit}`);
    saveState(state);
    return reqObj as T;
  }

  const resMatch = rawPath.match(/^\/api\/inventory\/resupply\/([^/]+)$/);
  if (resMatch && method === 'PATCH') {
    assertPerm(user, 'create_resupply');
    const reqObj = state.resupplyRequests.find((r) => r.id === resMatch[1]);
    if (!reqObj) throw new Error('Resupply request not found');
    reqObj.status = body.status;
    if (body.status === 'DELIVERED') {
      const item = state.inventory.find((i) => i.stationId === reqObj.stationId && i.sku === reqObj.item?.sku);
      if (item) {
        item.quantity += reqObj.requestedQty;
        item.status = computeStockStatus(item.quantity, item.minThreshold, item.criticalThreshold, item.expiryDate);
      }
    }
    saveState(state);
    return reqObj as T;
  }

  // Alerts
  if (rawPath === '/api/alerts' && method === 'GET') {
    return state.alerts as T;
  }

  const ackMatch = rawPath.match(/^\/api\/alerts\/([^/]+)\/acknowledge$/);
  if (ackMatch && method === 'POST') {
    assertPerm(user, 'acknowledge_alerts');
    const alert = state.alerts.find((a) => a.id === ackMatch[1]);
    if (!alert) throw new Error('Alert not found');
    alert.status = 'ACKNOWLEDGED';
    alert.acknowledgedBy = user.name;
    alert.acknowledgedAt = new Date().toISOString();
    addAudit(state, user, 'ACKNOWLEDGE_ALERT', alert.alertCode, alert.title);
    saveState(state);
    return alert as T;
  }

  const assignMatch = rawPath.match(/^\/api\/alerts\/([^/]+)\/assign$/);
  if (assignMatch && method === 'POST') {
    assertPerm(user, 'acknowledge_alerts');
    const alert = state.alerts.find((a) => a.id === assignMatch[1]);
    if (!alert) throw new Error('Alert not found');
    alert.assignedTo = body.assignedTo;
    addAudit(state, user, 'ASSIGN_ALERT', alert.alertCode, `Assigned to ${body.assignedTo}`);
    saveState(state);
    return alert as T;
  }

  const resolveMatch = rawPath.match(/^\/api\/alerts\/([^/]+)\/resolve$/);
  if (resolveMatch && method === 'POST') {
    assertPerm(user, 'resolve_alerts');
    const alert = state.alerts.find((a) => a.id === resolveMatch[1]);
    if (!alert) throw new Error('Alert not found');
    alert.status = 'RESOLVED';
    alert.resolvedBy = user.name;
    alert.resolvedAt = new Date().toISOString();
    if (alert.station?.code) evaluateAlertsForStation(state, alert.station.code);
    addAudit(state, user, 'RESOLVE_ALERT', alert.alertCode, alert.title);
    saveState(state);
    return alert as T;
  }

  // Sync & Connectivity
  if (rawPath === '/api/sync/events' && method === 'GET') {
    return state.syncEvents as T;
  }

  if (rawPath === '/api/sync/batch' && method === 'POST') {
    assertPerm(user, 'sync_manage');
    const results: Array<{ eventId: string; status: string; note?: string }> = [];
    for (const item of body.events || []) {
      if (state.syncEvents.some((e) => e.eventId === item.eventId)) {
        results.push({ eventId: item.eventId, status: 'DUPLICATE_SKIPPED' });
        continue;
      }
      const station = state.stations.find((s) => s.code === item.stationCode);
      const isConflict = Boolean(item.forceConflict);
      state.syncEvents.unshift({
        id: `sync-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
        eventId: item.eventId,
        stationId: station?.id || 'st-maitri',
        station: station ? { code: station.code, name: station.name } : { code: 'MAITRI', name: 'Maitri Research Station' },
        source: 'CLIENT_OFFLINE',
        entityType: item.entityType,
        payloadJson: JSON.stringify(item.payload || {}),
        status: isConflict ? 'CONFLICT' : 'SYNCED',
        retryCount: 0,
        conflictNote: isConflict ? 'Timestamp conflict flagged in Demo Sync Queue' : null,
        clientTimestamp: item.clientTimestamp,
        syncedAt: isConflict ? null : new Date().toISOString(),
        createdAt: new Date().toISOString()
      });
      results.push({ eventId: item.eventId, status: isConflict ? 'CONFLICT' : 'SYNCED' });
    }
    saveState(state);
    return { processed: results.length, syncedAt: new Date().toISOString(), results } as T;
  }

  const confMatch = rawPath.match(/^\/api\/sync\/resolve-conflict\/([^/]+)$/);
  if (confMatch && method === 'POST') {
    assertPerm(user, 'sync_manage');
    const ev = state.syncEvents.find((e) => e.id === confMatch[1]);
    if (!ev) throw new Error('Sync event not found');
    ev.status = 'SYNCED';
    ev.syncedAt = new Date().toISOString();
    ev.conflictNote = `Resolved (${body.resolution}) by ${user.name}`;
    addAudit(state, user, 'RESOLVE_SYNC_CONFLICT', ev.eventId, body.resolution);
    saveState(state);
    return ev as T;
  }

  if (rawPath === '/api/sync/connectivity' && method === 'POST') {
    assertPerm(user, 'sync_manage');
    const code = body.stationCode as StationCode;
    const station = state.stations.find((s) => s.code === code);
    if (station) {
      state.simulator.profiles[code].connectivityMode = body.mode;
      station.connectivity =
        body.mode === 'OFFLINE'
          ? 'OFFLINE'
          : body.mode === 'RECONNECTING'
          ? 'SYNCING'
          : body.mode === 'LIMITED' || body.mode === 'HIGH_LATENCY'
          ? 'LIMITED'
          : 'ONLINE';
      evaluateAlertsForStation(state, code);
      addAudit(state, user, 'SIMULATE_CONNECTIVITY_MODE', code, `Mode -> ${body.mode}`);
      saveState(state);
    }
    return { ok: true, state: state.simulator } as T;
  }

  // Simulator
  if (rawPath === '/api/simulator/state' && method === 'GET') {
    return state.simulator as T;
  }

  if (rawPath === '/api/simulator/control' && method === 'POST') {
    assertPerm(user, 'run_simulator');
    if (body.speedMultiplier) state.simulator.speedMultiplier = body.speedMultiplier;
    if (body.action === 'START') state.simulator.running = true;
    if (body.action === 'STOP') state.simulator.running = false;
    saveState(state);
    if (body.action === 'STEP') {
      const next = stepDemoSimulation();
      return next.simulator as T;
    }
    return state.simulator as T;
  }

  if (rawPath === '/api/simulator/inject-fault' && method === 'POST') {
    assertPerm(user, 'run_simulator');
    const code = body.stationCode as StationCode;
    const profile = state.simulator.profiles[code];
    if (body.fault === 'RESET_NOMINAL') {
      profile.activeFaults = [];
      profile.overrides = {};
      profile.generatorRunning = true;
      profile.connectivityMode = 'NORMAL';
      const st = state.stations.find((s) => s.code === code);
      if (st) st.connectivity = 'ONLINE';
    } else if (!profile.activeFaults.includes(body.fault)) {
      profile.activeFaults.push(body.fault);
      if (body.fault === 'GENERATOR_FAILURE') profile.generatorRunning = false;
      if (body.fault === 'NETWORK_INTERRUPTION') {
        profile.connectivityMode = 'OFFLINE';
        const st = state.stations.find((s) => s.code === code);
        if (st) st.connectivity = 'OFFLINE';
      }
    }
    addAudit(state, user, 'SIMULATOR_FAULT_INJECTION', code, body.fault);
    saveState(state);
    const next = stepDemoSimulation(code);
    return next.simulator as T;
  }

  if (rawPath === '/api/simulator/override' && method === 'POST') {
    assertPerm(user, 'run_simulator');
    const code = body.stationCode as StationCode;
    const profile = state.simulator.profiles[code];
    if (body.value === null) delete profile.overrides[body.sensorCode];
    else profile.overrides[body.sensorCode] = Number(body.value);
    saveState(state);
    const next = stepDemoSimulation(code);
    return next.simulator as T;
  }

  // Analytics & Architecture
  if (rawPath === '/api/analytics/reports') {
    const st = params.get('station')?.toUpperCase();
    const filterSt = <T extends { station?: { code: string } }>(arr: T[]) =>
      st && st !== 'ALL' ? arr.filter((x) => x.station?.code === st) : arr;
    const energy = filterSt(state.energyRecords);
    const environment = filterSt(state.envRecords);
    const assets = filterSt(state.assets);
    const workOrders = filterSt(state.workOrders);
    const inventory = filterSt(state.inventory);
    const alerts = filterSt(state.alerts);
    const syncEvents = filterSt(state.syncEvents);

    return {
      reportType: params.get('type') || 'daily-operations',
      generatedAt: new Date().toISOString(),
      dataNotice: 'Frontend Demo Mode — calculated from browser-stored simulated telemetry records.',
      summary: {
        energyRecords: energy.length,
        environmentalRecords: environment.length,
        avgAssetHealth: assets.length
          ? Number((assets.reduce((a, b) => a + b.healthScore, 0) / assets.length).toFixed(1))
          : 0,
        openWorkOrders: workOrders.filter((w) => w.status !== 'COMPLETED').length,
        lowOrCriticalInventory: inventory.filter((i) => i.status !== 'NORMAL').length,
        activeAlerts: alerts.filter((a) => a.status !== 'RESOLVED').length,
        syncedEvents: syncEvents.filter((s) => s.status === 'SYNCED').length,
        queuedEvents: syncEvents.filter((s) => s.status === 'QUEUED').length
      },
      energy,
      environment,
      assets,
      maintenance: [],
      workOrders,
      inventory,
      alerts,
      syncEvents
    } as T;
  }

  if (rawPath === '/api/analytics/audit-logs') {
    assertRole(user, ['Administrator', 'Operations Manager']);
    return state.auditLogs as T;
  }

  if (rawPath === '/api/analytics/architecture') {
    return {
      mqtt: {
        enabled: true,
        brokerStatus: 'SIMULATED_LOCAL',
        port: 1883,
        messagesPublished: state.mqttPublished,
        messagesReceived: state.mqttReceived,
        lastTopic: 'polaris/stations/MAITRI/telemetry',
        lastPayloadAt: new Date().toISOString()
      },
      simulator: state.simulator,
      databaseCounts: {
        sensors: state.sensors.length,
        sensorReadings: state.energyRecords.length * 9,
        alerts: state.alerts.length,
        syncEvents: state.syncEvents.length
      }
    } as T;
  }

  throw new Error(`Unsupported demo endpoint: ${method} ${rawPath}`);
}
