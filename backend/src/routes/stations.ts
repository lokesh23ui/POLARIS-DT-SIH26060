import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (_req, res) => {
  const stations = await prisma.station.findMany({
    orderBy: { establishedYear: 'asc' }
  });

  const enriched = await Promise.all(
    stations.map(async (s) => {
      const [latestEnergy, latestEnv, activeAlertCount, buildings, assets, invAlerts] = await Promise.all([
        prisma.energyRecord.findFirst({ where: { stationId: s.id }, orderBy: { recordedAt: 'desc' } }),
        prisma.environmentalRecord.findFirst({ where: { stationId: s.id }, orderBy: { recordedAt: 'desc' } }),
        prisma.alert.count({ where: { stationId: s.id, status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } } }),
        prisma.building.findMany({ where: { stationId: s.id } }),
        prisma.asset.findMany({ where: { stationId: s.id } }),
        prisma.inventoryItem.count({ where: { stationId: s.id, status: { in: ['LOW STOCK', 'CRITICAL', 'EXPIRED'] } } })
      ]);

      const avgAssetHealth = assets.length
        ? Number((assets.reduce((sum, a) => sum + a.healthScore, 0) / assets.length).toFixed(1))
        : 100;

      const avgInfraHealth = buildings.length
        ? Number((buildings.reduce((sum, b) => sum + b.healthScore, 0) / buildings.length).toFixed(1))
        : 100;

      return {
        ...s,
        latestEnergy,
        latestEnv,
        activeAlertCount,
        inventoryWarningCount: invAlerts,
        avgAssetHealth,
        avgInfraHealth,
        buildingCount: buildings.length,
        assetCount: assets.length
      };
    })
  );

  res.json(enriched);
});

router.get('/:code/twin', requireAuth, async (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const station = await prisma.station.findUnique({ where: { code } });
  if (!station) {
    res.status(404).json({ error: 'Station not found' });
    return;
  }

  const [buildings, latestEnv, latestEnergy] = await Promise.all([
    prisma.building.findMany({
      where: { stationId: station.id },
      include: {
        assets: {
          include: {
            maintenanceRecs: { orderBy: { performedAt: 'desc' }, take: 5 }
          }
        },
        sensors: true,
        alerts: {
          where: { status: { in: ['ACTIVE', 'ACKNOWLEDGED'] } },
          orderBy: { createdAt: 'desc' }
        }
      },
      orderBy: { code: 'asc' }
    }),
    prisma.environmentalRecord.findFirst({ where: { stationId: station.id }, orderBy: { recordedAt: 'desc' } }),
    prisma.energyRecord.findFirst({ where: { stationId: station.id }, orderBy: { recordedAt: 'desc' } })
  ]);

  res.json({
    station,
    buildings,
    latestEnv,
    latestEnergy
  });
});

export default router;
