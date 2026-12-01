import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth, requireRoles } from '../middleware/auth';
import { mqttService } from '../services/mqttService';
import { simulatorService } from '../services/simulatorService';

const router = Router();

router.get('/reports', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const reportType = (req.query.type as string | undefined) || 'daily-operations';
  const fromStr = req.query.from as string | undefined;
  const toStr = req.query.to as string | undefined;

  const dateFilter: { gte?: Date; lte?: Date } = {};
  if (fromStr) dateFilter.gte = new Date(fromStr);
  if (toStr) {
    const end = new Date(toStr);
    end.setHours(23, 59, 59, 999);
    dateFilter.lte = end;
  }

  const stationWhere = stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {};
  const hasDate = Boolean(dateFilter.gte || dateFilter.lte);

  const [energy, environment, assets, maintenance, workOrders, inventory, alerts, syncEvents] = await Promise.all([
    prisma.energyRecord.findMany({
      where: { ...stationWhere, ...(hasDate ? { recordedAt: dateFilter } : {}) },
      include: { station: { select: { code: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 60
    }),
    prisma.environmentalRecord.findMany({
      where: { ...stationWhere, ...(hasDate ? { recordedAt: dateFilter } : {}) },
      include: { station: { select: { code: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 60
    }),
    prisma.asset.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } },
      orderBy: { healthScore: 'asc' }
    }),
    prisma.maintenanceRecord.findMany({
      where: { ...stationWhere, ...(hasDate ? { performedAt: dateFilter } : {}) },
      include: { station: { select: { code: true } }, asset: { select: { assetCode: true, name: true } } },
      orderBy: { performedAt: 'desc' },
      take: 50
    }),
    prisma.workOrder.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } }, asset: { select: { assetCode: true, name: true } } },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.inventoryItem.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } },
      orderBy: { status: 'asc' }
    }),
    prisma.alert.findMany({
      where: { ...stationWhere, ...(hasDate ? { createdAt: dateFilter } : {}) },
      include: { station: { select: { code: true } } },
      orderBy: { createdAt: 'desc' },
      take: 80
    }),
    prisma.syncEvent.findMany({
      where: { ...stationWhere, ...(hasDate ? { createdAt: dateFilter } : {}) },
      include: { station: { select: { code: true } } },
      orderBy: { createdAt: 'desc' },
      take: 80
    })
  ]);

  res.json({
    reportType,
    generatedAt: new Date().toISOString(),
    dataNotice: 'All telemetry and operational records shown in this prototype use simulated / demo data.',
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
    energy: energy.reverse(),
    environment: environment.reverse(),
    assets,
    maintenance,
    workOrders,
    inventory,
    alerts,
    syncEvents
  });
});

router.get('/export.csv', requireAuth, async (req, res) => {
  const reportType = (req.query.type as string | undefined) || 'energy';
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const stationWhere = stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {};

  let csv = '';

  if (reportType === 'energy' || reportType === 'fuel' || reportType === 'daily-operations') {
    const rows = await prisma.energyRecord.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 100
    });
    csv = 'Station,Timestamp,GeneratorStatus,PowerGen_kW,PowerLoad_kW,FuelLevel_pct,FuelFlow_Lph,BatterySOC_pct,Voltage_V,Efficiency_pct,Simulated\n';
    csv += rows
      .map(
        (r) =>
          `${r.station.code},${r.recordedAt.toISOString()},${r.generatorStatus},${r.powerGenKw},${r.powerLoadKw},${r.fuelLevelPct},${r.fuelFlowLph},${r.batterySocPct},${r.voltageV},${r.efficiencyPct},${r.isSimulated}`
      )
      .join('\n');
  } else if (reportType === 'environment') {
    const rows = await prisma.environmentalRecord.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } },
      orderBy: { recordedAt: 'desc' },
      take: 100
    });
    csv = 'Station,Timestamp,IndoorTemp_C,OutdoorTemp_C,Humidity_pct,Pressure_hPa,WindSpeed_ms,WindDir_deg,WaterTemp_C,WaterPressure_bar,Simulated\n';
    csv += rows
      .map(
        (r) =>
          `${r.station.code},${r.recordedAt.toISOString()},${r.indoorTempC},${r.outdoorTempC},${r.humidityPct},${r.pressureHpa},${r.windSpeedMs},${r.windDirDeg},${r.waterTempC},${r.waterPressureBar},${r.isSimulated}`
      )
      .join('\n');
  } else if (reportType === 'inventory') {
    const rows = await prisma.inventoryItem.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } }
    });
    csv = 'Station,SKU,Name,Category,Quantity,Unit,MinThreshold,CriticalThreshold,Status,Location\n';
    csv += rows
      .map(
        (r) =>
          `${r.station.code},${r.sku},"${r.name}",${r.category},${r.quantity},${r.unit},${r.minThreshold},${r.criticalThreshold},${r.status},"${r.storageLocation}"`
      )
      .join('\n');
  } else if (reportType === 'alerts') {
    const rows = await prisma.alert.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } },
      orderBy: { createdAt: 'desc' }
    });
    csv = 'AlertCode,Station,Severity,Type,Status,Title,CurrentValue,Threshold,CreatedAt\n';
    csv += rows
      .map(
        (r) =>
          `${r.alertCode},${r.station.code},${r.severity},${r.type},${r.status},"${r.title}",${r.currentValue},"${r.thresholdValue}",${r.createdAt.toISOString()}`
      )
      .join('\n');
  } else {
    const rows = await prisma.asset.findMany({
      where: stationWhere,
      include: { station: { select: { code: true } } }
    });
    csv = 'AssetCode,Station,Name,Category,Status,HealthScore,Location,AssignedTechnician\n';
    csv += rows
      .map(
        (r) =>
          `${r.assetCode},${r.station.code},"${r.name}",${r.category},${r.status},${r.healthScore},"${r.location}","${r.assignedTechnician ?? ''}"`
      )
      .join('\n');
  }

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="polaris-dt-${reportType}-report.csv"`);
  res.send(csv);
});

router.get('/audit-logs', requireAuth, requireRoles('Administrator', 'Operations Manager'), async (_req, res) => {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100
  });
  res.json(logs);
});

router.get('/architecture', requireAuth, async (_req, res) => {
  const [sensorCount, readingCount, alertCount, syncCount] = await Promise.all([
    prisma.sensor.count(),
    prisma.sensorReading.count(),
    prisma.alert.count(),
    prisma.syncEvent.count()
  ]);

  res.json({
    mqtt: mqttService.getMetrics(),
    simulator: simulatorService.getState(),
    databaseCounts: {
      sensors: sensorCount,
      sensorReadings: readingCount,
      alerts: alertCount,
      syncEvents: syncCount
    }
  });
});

export default router;
