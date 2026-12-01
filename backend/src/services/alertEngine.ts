import { Server as SocketIOServer } from 'socket.io';
import { prisma } from '../lib/prisma';

interface AlertCandidate {
  stationId: string;
  buildingId?: string | null;
  assetId?: string | null;
  sensorId?: string | null;
  type: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  title: string;
  description: string;
  currentValue: string;
  thresholdValue: string;
  recommendedAction: string;
}

async function upsertRuleAlert(candidate: AlertCandidate, io?: SocketIOServer) {
  const existing = await prisma.alert.findFirst({
    where: {
      stationId: candidate.stationId,
      type: candidate.type,
      sensorId: candidate.sensorId ?? null,
      status: { in: ['ACTIVE', 'ACKNOWLEDGED'] }
    }
  });

  if (existing) {
    // Update currentValue/severity if it escalated
    if (existing.currentValue !== candidate.currentValue || existing.severity !== candidate.severity) {
      const updated = await prisma.alert.update({
        where: { id: existing.id },
        data: {
          currentValue: candidate.currentValue,
          severity: candidate.severity,
          description: candidate.description
        }
      });
      io?.emit('alert:updated', updated);
    }
    return;
  }

  const alertCode = `ALT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
  const created = await prisma.alert.create({
    data: {
      alertCode,
      stationId: candidate.stationId,
      buildingId: candidate.buildingId ?? null,
      assetId: candidate.assetId ?? null,
      sensorId: candidate.sensorId ?? null,
      type: candidate.type,
      severity: candidate.severity,
      title: candidate.title,
      description: candidate.description,
      currentValue: candidate.currentValue,
      thresholdValue: candidate.thresholdValue,
      recommendedAction: candidate.recommendedAction,
      status: 'ACTIVE'
    }
  });

  io?.emit('alert:new', created);
}

export async function evaluateStationAlerts(stationId: string, io?: SocketIOServer): Promise<void> {
  const station = await prisma.station.findUnique({ where: { id: stationId } });
  if (!station) return;

  const [latestEnergy, sensors, buildings] = await Promise.all([
    prisma.energyRecord.findFirst({
      where: { stationId },
      orderBy: { recordedAt: 'desc' }
    }),
    prisma.sensor.findMany({ where: { stationId } }),
    prisma.building.findMany({ where: { stationId } })
  ]);

  // 1. Evaluate Energy & Generator Rules
  if (latestEnergy) {
    const genAsset = await prisma.asset.findFirst({
      where: { stationId, category: 'Generators' }
    });

    if (latestEnergy.generatorStatus === 'FAULT' || latestEnergy.generatorStatus === 'OFFLINE') {
      await upsertRuleAlert(
        {
          stationId,
          buildingId: genAsset?.buildingId,
          assetId: genAsset?.id,
          type: 'CRITICAL_POWER_FAILURE',
          severity: 'CRITICAL',
          title: `${station.code}: Primary Generator ${latestEnergy.generatorStatus}`,
          description: `Generator telemetry reports ${latestEnergy.generatorStatus} state; station load (${latestEnergy.powerLoadKw} kW) running on UPS/ESS reserve (${latestEnergy.batterySocPct}%).`,
          currentValue: `${latestEnergy.generatorStatus} (${latestEnergy.powerGenKw} kW)`,
          thresholdValue: 'RUNNING (> 25 kW)',
          recommendedAction: 'Switch to standby generator immediately, inspect fuel feed & governor fault codes.'
        },
        io
      );
    }

    if (latestEnergy.fuelLevelPct <= 28) {
      const isCrit = latestEnergy.fuelLevelPct <= 18;
      await upsertRuleAlert(
        {
          stationId,
          buildingId: genAsset?.buildingId,
          assetId: genAsset?.id,
          type: 'LOW_FUEL',
          severity: isCrit ? 'CRITICAL' : 'WARNING',
          title: `${station.code}: Polar Fuel Reserve ${isCrit ? 'Critically Low' : 'Low'}`,
          description: `Station fuel reserve dropped to ${latestEnergy.fuelLevelPct.toFixed(1)}% (${latestEnergy.fuelFlowLph.toFixed(1)} L/h burn rate).`,
          currentValue: `${latestEnergy.fuelLevelPct.toFixed(1)}%`,
          thresholdValue: isCrit ? '> 18%' : '> 28%',
          recommendedAction: 'Verify bulk tank valve line-up, reduce non-essential heating load, and schedule fuel transfer.'
        },
        io
      );
    }

    if (latestEnergy.powerGenKw > 0 && latestEnergy.powerLoadKw > latestEnergy.powerGenKw * 0.94) {
      await upsertRuleAlert(
        {
          stationId,
          buildingId: genAsset?.buildingId,
          assetId: genAsset?.id,
          type: 'ABNORMAL_POWER_CONSUMPTION',
          severity: latestEnergy.powerLoadKw >= latestEnergy.powerGenKw ? 'CRITICAL' : 'WARNING',
          title: `${station.code}: High Electrical Load Ratio`,
          description: `Station demand (${latestEnergy.powerLoadKw.toFixed(1)} kW) is approaching or exceeding generator output (${latestEnergy.powerGenKw.toFixed(1)} kW).`,
          currentValue: `${latestEnergy.powerLoadKw.toFixed(1)} kW`,
          thresholdValue: `<= ${(latestEnergy.powerGenKw * 0.94).toFixed(1)} kW`,
          recommendedAction: 'Shed non-critical lab/heating loads and bring secondary generator online.'
        },
        io
      );
    }
  }

  // 2. Evaluate Sensor Threshold & Connectivity Rules
  for (const sensor of sensors) {
    if (!sensor.isOnline) {
      await upsertRuleAlert(
        {
          stationId,
          buildingId: sensor.buildingId,
          assetId: sensor.assetId,
          sensorId: sensor.id,
          type: 'SENSOR_MALFUNCTION',
          severity: 'WARNING',
          title: `${station.code}: Sensor Disconnected (${sensor.name})`,
          description: `Edge gateway lost heartbeat from sensor ${sensor.sensorCode}.`,
          currentValue: 'OFFLINE',
          thresholdValue: 'ONLINE',
          recommendedAction: 'Check local edge busbar, RS-485/MQTT node power, and cable thermal jacket.'
        },
        io
      );
      continue;
    }

    const outOfCrit = sensor.lastValue < sensor.minThreshold || sensor.lastValue > sensor.maxThreshold;
    const outOfWarn = sensor.lastValue < sensor.warningLow || sensor.lastValue > sensor.warningHigh;

    if (outOfCrit || outOfWarn) {
      const alertType =
        sensor.type === 'WATER_PRESSURE'
          ? 'WATER_PUMP_MALFUNCTION'
          : sensor.type === 'INDOOR_TEMP' || sensor.type === 'OUTDOOR_TEMP'
          ? 'TEMPERATURE_EXCURSION'
          : sensor.type === 'FUEL_LEVEL'
          ? 'LOW_FUEL'
          : 'EQUIPMENT_FAULT';

      const recommendedAction =
        sensor.type === 'WATER_PRESSURE'
          ? 'Inspect trace heating on intake line, verify pump impeller & backup pump changeover.'
          : sensor.type === 'INDOOR_TEMP'
          ? 'Inspect HVAC hydronic loop, damper seals, and building envelope doors.'
          : sensor.type === 'OUTDOOR_TEMP' || sensor.type === 'WIND_SPEED'
          ? 'Enforce extreme weather outdoor movement halt and verify stilt/shell anchoring sensors.'
          : 'Inspect linked equipment telemetry and dispatch Station Engineer.';

      await upsertRuleAlert(
        {
          stationId,
          buildingId: sensor.buildingId,
          assetId: sensor.assetId,
          sensorId: sensor.id,
          type: alertType,
          severity: outOfCrit ? 'CRITICAL' : 'WARNING',
          title: `${station.code}: ${sensor.name} ${outOfCrit ? 'Critical Excursion' : 'Threshold Warning'}`,
          description: `Simulated sensor ${sensor.sensorCode} reported ${sensor.lastValue} ${sensor.unit}, outside configured operating band.`,
          currentValue: `${sensor.lastValue} ${sensor.unit}`,
          thresholdValue: outOfCrit
            ? `${sensor.minThreshold} to ${sensor.maxThreshold} ${sensor.unit}`
            : `${sensor.warningLow} to ${sensor.warningHigh} ${sensor.unit}`,
          recommendedAction
        },
        io
      );
    }
  }

  // 3. Evaluate Communication State
  if (station.connectivity === 'OFFLINE') {
    await upsertRuleAlert(
      {
        stationId,
        type: 'COMMUNICATION_FAILURE',
        severity: 'CRITICAL',
        title: `${station.code}: Satellite Link Offline — Edge Buffering Active`,
        description: `Remote link to ${station.name} is offline. Telemetry is being buffered locally for store-and-forward sync.`,
        currentValue: 'OFFLINE',
        thresholdValue: 'ONLINE / LIMITED',
        recommendedAction: 'Switch to Iridium backup telemetry channel or await satellite pass window.'
      },
      io
    );
  }

  // 4. Recompute Building Health & Status from active alerts and sensors
  const activeAlerts = await prisma.alert.findMany({
    where: { stationId, status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } }
  });

  for (const bld of buildings) {
    const bldAlerts = activeAlerts.filter((a) => a.buildingId === bld.id);
    const hasCritical = bldAlerts.some((a) => a.severity === 'CRITICAL');
    const hasWarning = bldAlerts.some((a) => a.severity === 'WARNING');

    const newStatus = hasCritical ? 'CRITICAL' : hasWarning ? 'WARNING' : 'NOMINAL';
    const penalty = bldAlerts.reduce((acc, a) => acc + (a.severity === 'CRITICAL' ? 22 : 9), 0);
    const newHealth = Math.max(35, Math.min(99, 96 - penalty));

    if (bld.status !== newStatus || Math.abs(bld.healthScore - newHealth) > 0.5) {
      await prisma.building.update({
        where: { id: bld.id },
        data: { status: newStatus, healthScore: Number(newHealth.toFixed(1)) }
      });
    }
  }

  // 5. Update Station Status
  const stationCrit = activeAlerts.some((a) => a.severity === 'CRITICAL');
  const stationWarn = activeAlerts.some((a) => a.severity === 'WARNING');
  const derivedStationStatus =
    station.connectivity === 'OFFLINE'
      ? 'OFFLINE'
      : stationCrit
      ? 'ALERT'
      : stationWarn
      ? 'DEGRADED'
      : 'OPERATIONAL';

  if (station.status !== derivedStationStatus) {
    await prisma.station.update({
      where: { id: stationId },
      data: { status: derivedStationStatus }
    });
  }
}

export async function evaluateInventoryAlerts(stationId: string, io?: SocketIOServer): Promise<void> {
  const station = await prisma.station.findUnique({ where: { id: stationId } });
  if (!station) return;
  const items = await prisma.inventoryItem.findMany({ where: { stationId } });

  for (const item of items) {
    if (item.status === 'CRITICAL' || item.status === 'EXPIRED') {
      await upsertRuleAlert(
        {
          stationId,
          type: 'CRITICAL_INVENTORY',
          severity: item.status === 'CRITICAL' ? 'CRITICAL' : 'WARNING',
          title: `${station.code}: ${item.status} Inventory — ${item.name}`,
          description: `SKU ${item.sku} status is ${item.status} (${item.quantity} ${item.unit}) at ${item.storageLocation}.`,
          currentValue: `${item.quantity} ${item.unit} (${item.status})`,
          thresholdValue: `> ${item.criticalThreshold} ${item.unit}`,
          recommendedAction: 'Create urgent resupply request and verify alternate station stock.'
        },
        io
      );
    }
  }
}
