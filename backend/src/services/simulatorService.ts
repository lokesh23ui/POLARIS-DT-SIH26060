import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';
import { evaluateStationAlerts } from './alertEngine';
import { mqttService } from './mqttService';

export type FaultType =
  | 'GENERATOR_FAILURE'
  | 'POWER_LOAD_SPIKE'
  | 'FUEL_SHORTAGE'
  | 'TEMP_EXCURSION'
  | 'WATER_PUMP_FAILURE'
  | 'SENSOR_DISCONNECT'
  | 'NETWORK_INTERRUPTION'
  | 'RESET_NOMINAL';

export interface StationSimProfile {
  stationCode: 'MAITRI' | 'BHARATI';
  generatorRunning: boolean;
  activeFaults: FaultType[];
  overrides: Record<string, number>;
  connectivityMode: 'NORMAL' | 'LIMITED' | 'HIGH_LATENCY' | 'OFFLINE' | 'RECONNECTING';
  lastTickAt: string | null;
}

class SimulatorService {
  private io: SocketIOServer | null = null;
  private timer: NodeJS.Timeout | null = null;
  private running = true;
  private speedMultiplier: 1 | 2 | 5 = 1;
  private tickCount = 0;

  private profiles: Record<'MAITRI' | 'BHARATI', StationSimProfile> = {
    MAITRI: {
      stationCode: 'MAITRI',
      generatorRunning: true,
      activeFaults: [],
      overrides: {},
      connectivityMode: 'NORMAL',
      lastTickAt: null
    },
    BHARATI: {
      stationCode: 'BHARATI',
      generatorRunning: true,
      activeFaults: [],
      overrides: {},
      connectivityMode: 'NORMAL',
      lastTickAt: null
    }
  };

  init(io: SocketIOServer): void {
    this.io = io;
    if (this.running) {
      this.scheduleNextTick();
    }
  }

  private scheduleNextTick(): void {
    if (this.timer) clearTimeout(this.timer);
    if (!this.running) return;
    const baseMs = 5000;
    const interval = Math.max(1000, Math.round(baseMs / this.speedMultiplier));
    this.timer = setTimeout(async () => {
      try {
        await this.stepAll();
      } catch (err) {
        console.error('[Simulator] Tick error:', err);
      } finally {
        this.scheduleNextTick();
      }
    }, interval);
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.io?.emit('simulator:state', this.getState());
  }

  start(): void {
    this.running = true;
    this.scheduleNextTick();
    this.io?.emit('simulator:state', this.getState());
  }

  setSpeed(speed: 1 | 2 | 5): void {
    this.speedMultiplier = speed;
    if (this.running) this.scheduleNextTick();
    this.io?.emit('simulator:state', this.getState());
  }

  setSensorOverride(stationCode: 'MAITRI' | 'BHARATI', sensorCode: string, value: number | null): void {
    const profile = this.profiles[stationCode];
    if (value === null) {
      delete profile.overrides[sensorCode];
    } else {
      profile.overrides[sensorCode] = value;
    }
    this.io?.emit('simulator:state', this.getState());
  }

  async setGeneratorState(stationCode: 'MAITRI' | 'BHARATI', running: boolean): Promise<void> {
    const profile = this.profiles[stationCode];
    profile.generatorRunning = running;
    if (!running && !profile.activeFaults.includes('GENERATOR_FAILURE')) {
      profile.activeFaults.push('GENERATOR_FAILURE');
    }
    if (running) {
      profile.activeFaults = profile.activeFaults.filter((f) => f !== 'GENERATOR_FAILURE');
    }
    await this.stepStation(stationCode);
    this.io?.emit('simulator:state', this.getState());
  }

  async setConnectivityMode(
    stationCode: 'MAITRI' | 'BHARATI',
    mode: StationSimProfile['connectivityMode']
  ): Promise<void> {
    const profile = this.profiles[stationCode];
    profile.connectivityMode = mode;

    const mappedStationConn =
      mode === 'OFFLINE'
        ? 'OFFLINE'
        : mode === 'RECONNECTING'
        ? 'SYNCING'
        : mode === 'LIMITED' || mode === 'HIGH_LATENCY'
        ? 'LIMITED'
        : 'ONLINE';

    const station = await prisma.station.findUnique({ where: { code: stationCode } });
    if (station) {
      await prisma.station.update({
        where: { id: station.id },
        data: {
          connectivity: mappedStationConn,
          ...(mappedStationConn === 'ONLINE' ? { lastSyncAt: new Date() } : {})
        }
      });

      if (mode === 'OFFLINE') {
        if (!profile.activeFaults.includes('NETWORK_INTERRUPTION')) {
          profile.activeFaults.push('NETWORK_INTERRUPTION');
        }
      } else {
        profile.activeFaults = profile.activeFaults.filter((f) => f !== 'NETWORK_INTERRUPTION');
        // Flush any queued edge gateway events on reconnection
        if (mode === 'NORMAL' || mode === 'RECONNECTING') {
          await prisma.syncEvent.updateMany({
            where: { stationId: station.id, status: { in: ['QUEUED', 'FAILED'] } },
            data: { status: 'SYNCED', syncedAt: new Date() }
          });
          if (mode === 'RECONNECTING') {
            profile.connectivityMode = 'NORMAL';
            await prisma.station.update({
              where: { id: station.id },
              data: { connectivity: 'ONLINE', lastSyncAt: new Date() }
            });
          }
        }
      }
      await evaluateStationAlerts(station.id, this.io ?? undefined);
    }

    this.io?.emit('simulator:state', this.getState());
  }

  async injectFault(stationCode: 'MAITRI' | 'BHARATI', fault: FaultType): Promise<void> {
    const profile = this.profiles[stationCode];

    if (fault === 'RESET_NOMINAL') {
      profile.activeFaults = [];
      profile.overrides = {};
      profile.generatorRunning = true;
      await this.setConnectivityMode(stationCode, 'NORMAL');

      const station = await prisma.station.findUnique({ where: { code: stationCode } });
      if (station) {
        await prisma.sensor.updateMany({
          where: { stationId: station.id },
          data: { isOnline: true }
        });
      }
      await this.stepStation(stationCode);
      this.io?.emit('simulator:state', this.getState());
      return;
    }

    if (!profile.activeFaults.includes(fault)) {
      profile.activeFaults.push(fault);
    }

    if (fault === 'GENERATOR_FAILURE') {
      profile.generatorRunning = false;
    }
    if (fault === 'NETWORK_INTERRUPTION') {
      await this.setConnectivityMode(stationCode, 'OFFLINE');
    }

    await this.stepStation(stationCode);
    this.io?.emit('simulator:state', this.getState());
  }

  async stepAll(): Promise<void> {
    this.tickCount += 1;
    await this.stepStation('MAITRI');
    await this.stepStation('BHARATI');
    this.io?.emit('simulator:state', this.getState());
  }

  private clamp(val: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, val));
  }

  private jitter(base: number, span: number, min: number, max: number): number {
    const delta = (Math.random() - 0.5) * 2 * span;
    return Number(this.clamp(base + delta, min, max).toFixed(2));
  }

  async stepStation(stationCode: 'MAITRI' | 'BHARATI'): Promise<void> {
    const station = await prisma.station.findUnique({ where: { code: stationCode } });
    if (!station) return;

    const profile = this.profiles[stationCode];
    const [prevEnergy, prevEnv, sensors] = await Promise.all([
      prisma.energyRecord.findFirst({ where: { stationId: station.id }, orderBy: { recordedAt: 'desc' } }),
      prisma.environmentalRecord.findFirst({ where: { stationId: station.id }, orderBy: { recordedAt: 'desc' } }),
      prisma.sensor.findMany({ where: { stationId: station.id } })
    ]);

    const isMaitri = stationCode === 'MAITRI';
    const hasGenFault = profile.activeFaults.includes('GENERATOR_FAILURE') || !profile.generatorRunning;
    const hasLoadSpike = profile.activeFaults.includes('POWER_LOAD_SPIKE');
    const hasFuelShortage = profile.activeFaults.includes('FUEL_SHORTAGE');
    const hasTempExcursion = profile.activeFaults.includes('TEMP_EXCURSION');
    const hasWaterFault = profile.activeFaults.includes('WATER_PUMP_FAILURE');
    const hasSensorDisconnect = profile.activeFaults.includes('SENSOR_DISCONNECT');

    // Energy calculation
    const ratedGen = isMaitri ? 88 : 126;
    const baseLoad = isMaitri ? 68 : 102;
    const powerGenKw = hasGenFault ? 0 : this.jitter(prevEnergy?.powerGenKw ?? ratedGen, 2.8, ratedGen - 14, ratedGen + 16);
    const powerLoadKw = hasLoadSpike
      ? this.jitter(isMaitri ? 114 : 162, 3.5, isMaitri ? 105 : 152, isMaitri ? 124 : 175)
      : this.jitter(prevEnergy?.powerLoadKw ?? baseLoad, 2.4, baseLoad - 14, baseLoad + 14);

    let fuelLevelPct = hasFuelShortage
      ? 14.5
      : Math.max(10, Number(((prevEnergy?.fuelLevelPct ?? 75) - (hasGenFault ? 0 : 0.02)).toFixed(2)));
    const fuelFlowLph = hasGenFault ? 0 : Number((powerGenKw * 0.21).toFixed(1));
    const batterySocPct = hasGenFault
      ? Math.max(18, Number(((prevEnergy?.batterySocPct ?? 88) - 2.4).toFixed(1)))
      : this.jitter(prevEnergy?.batterySocPct ?? 90, 0.8, 70, 99);
    const voltageV = hasGenFault ? 388 : this.jitter(415, 1.8, 405, 424);
    const currentA = Number(((powerLoadKw * 1000) / (voltageV * 1.732)).toFixed(1));
    const efficiencyPct = hasGenFault ? 0 : this.jitter(isMaitri ? 85 : 88, 1.2, 72, 95);

    const energyRec = await prisma.energyRecord.create({
      data: {
        stationId: station.id,
        generatorStatus: hasGenFault ? 'FAULT' : 'RUNNING',
        powerGenKw,
        powerLoadKw,
        fuelLevelPct,
        fuelFlowLph,
        batterySocPct,
        voltageV,
        currentA,
        efficiencyPct,
        isSimulated: true
      }
    });

    // Environmental calculation
    const indoorTempC = hasTempExcursion
      ? this.jitter(11.5, 0.6, 8, 13.5)
      : this.jitter(prevEnv?.indoorTempC ?? (isMaitri ? 21.4 : 22.1), 0.3, 18.5, 24.5);
    const outdoorTempC = hasTempExcursion
      ? this.jitter(-46.5, 0.9, -52, -43)
      : this.jitter(prevEnv?.outdoorTempC ?? (isMaitri ? -14.2 : -11.6), 0.7, -34, 2);
    const humidityPct = this.jitter(prevEnv?.humidityPct ?? (isMaitri ? 39 : 42), 1.4, 25, 62);
    const pressureHpa = this.jitter(prevEnv?.pressureHpa ?? (isMaitri ? 985 : 991), 0.9, 950, 1025);
    const windSpeedMs = this.jitter(prevEnv?.windSpeedMs ?? (isMaitri ? 13 : 15), 1.8, 2, 34);
    const windDirDeg = Math.round(this.jitter(prevEnv?.windDirDeg ?? 130, 8, 0, 359));
    const snowfallMm = windSpeedMs > 18 ? this.jitter(1.8, 0.8, 0.2, 4.5) : 0;
    const waterPressureBar = hasWaterFault
      ? this.jitter(0.8, 0.2, 0.3, 1.3)
      : this.jitter(prevEnv?.waterPressureBar ?? (isMaitri ? 3.6 : 4.1), 0.15, 2.7, 4.9);
    const waterTempC = this.jitter(prevEnv?.waterTempC ?? (isMaitri ? 4.2 : 6.4), 0.2, 2.0, 9.0);
    const waterPh = this.jitter(prevEnv?.waterPh ?? 7.3, 0.05, 6.8, 7.9);

    const envRec = await prisma.environmentalRecord.create({
      data: {
        stationId: station.id,
        indoorTempC,
        outdoorTempC,
        humidityPct,
        pressureHpa,
        windSpeedMs,
        windDirDeg,
        snowfallMm,
        waterTempC,
        waterPh,
        waterPressureBar,
        isSimulated: true
      }
    });

    // Map values to sensors & apply manual overrides
    const typeValueMap: Record<string, number> = {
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

    for (const sensor of sensors) {
      const overrideVal = profile.overrides[sensor.sensorCode];
      const nextVal = overrideVal !== undefined ? overrideVal : typeValueMap[sensor.type] ?? sensor.lastValue;
      const isOnline = !(hasSensorDisconnect && (sensor.type === 'OUTDOOR_TEMP' || sensor.type === 'WIND_SPEED'));

      await prisma.sensor.update({
        where: { id: sensor.id },
        data: {
          lastValue: Number(nextVal.toFixed(2)),
          isOnline,
          lastReadingAt: new Date()
        }
      });

      await prisma.sensorReading.create({
        data: {
          sensorId: sensor.id,
          stationId: station.id,
          value: Number(nextVal.toFixed(2)),
          unit: sensor.unit,
          quality: isOnline ? 'GOOD' : 'FAULT',
          isSimulated: true,
          eventId: `sim-${stationCode}-${sensor.sensorCode}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`
        }
      });
    }

    profile.lastTickAt = new Date().toISOString();

    const mqttPayload = {
      stationCode,
      simulated: true,
      timestamp: profile.lastTickAt,
      energy: { powerGenKw, powerLoadKw, fuelLevelPct, batterySocPct, generatorStatus: energyRec.generatorStatus },
      environment: { indoorTempC, outdoorTempC, humidityPct, pressureHpa, windSpeedMs, waterPressureBar }
    };

    // If station is OFFLINE, queue edge sync event instead of live cloud broadcast
    if (profile.connectivityMode === 'OFFLINE') {
      await prisma.syncEvent.create({
        data: {
          eventId: `edge-${stationCode}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`,
          stationId: station.id,
          source: 'EDGE_GATEWAY',
          entityType: 'TELEMETRY_PACKET',
          payloadJson: JSON.stringify(mqttPayload),
          status: 'QUEUED',
          clientTimestamp: new Date()
        }
      });
      await evaluateStationAlerts(station.id, this.io ?? undefined);
      return;
    }

    mqttService.publishTelemetry(stationCode, mqttPayload);
    await prisma.station.update({
      where: { id: station.id },
      data: { lastSyncAt: new Date() }
    });
    await evaluateStationAlerts(station.id, this.io ?? undefined);

    this.io?.emit('telemetry:update', {
      stationCode,
      simulated: true,
      energy: energyRec,
      environment: envRec,
      connectivityMode: profile.connectivityMode,
      timestamp: profile.lastTickAt
    });
  }

  getState() {
    return {
      running: this.running,
      speedMultiplier: this.speedMultiplier,
      tickCount: this.tickCount,
      profiles: this.profiles
    };
  }
}

export const simulatorService = new SimulatorService();
