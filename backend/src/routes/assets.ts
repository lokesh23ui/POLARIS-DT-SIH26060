import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const category = req.query.category as string | undefined;
  const search = (req.query.search as string | undefined)?.toLowerCase();

  const assets = await prisma.asset.findMany({
    where: {
      ...(stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {}),
      ...(category && category !== 'ALL' ? { category } : {})
    },
    include: {
      station: { select: { code: true, name: true } },
      building: { select: { code: true, name: true } },
      maintenanceRecs: { orderBy: { performedAt: 'desc' }, take: 5 },
      workOrders: { orderBy: { createdAt: 'desc' }, take: 5 }
    },
    orderBy: { assetCode: 'asc' }
  });

  const filtered = search
    ? assets.filter(
        (a) =>
          a.name.toLowerCase().includes(search) ||
          a.assetCode.toLowerCase().includes(search) ||
          a.location.toLowerCase().includes(search)
      )
    : assets;

  res.json(filtered);
});

const maintSchema = z.object({
  type: z.enum(['PREVENTIVE', 'CORRECTIVE', 'INSPECTION', 'CALIBRATION']),
  summary: z.string().min(4),
  technician: z.string().min(2),
  notes: z.string().optional(),
  nextMaintenanceDays: z.number().min(1).max(365).optional()
});

router.post('/:id/maintenance', requireAuth, requirePermission('manage_work_orders'), async (req: AuthRequest, res) => {
  const parsed = maintSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid maintenance record payload' });
    return;
  }

  const asset = await prisma.asset.findUnique({ where: { id: String(req.params.id) } });
  if (!asset) {
    res.status(404).json({ error: 'Asset not found' });
    return;
  }

  const record = await prisma.maintenanceRecord.create({
    data: {
      assetId: asset.id,
      stationId: asset.stationId,
      type: parsed.data.type,
      summary: parsed.data.summary,
      technician: parsed.data.technician,
      notes: parsed.data.notes ?? null
    }
  });

  const nextDate = new Date(Date.now() + (parsed.data.nextMaintenanceDays ?? 30) * 86400000);
  await prisma.asset.update({
    where: { id: asset.id },
    data: {
      lastInspection: new Date(),
      nextMaintenance: nextDate,
      healthScore: Math.min(99, asset.healthScore + 4),
      status: 'OPERATIONAL'
    }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'LOG_MAINTENANCE',
      resource: asset.assetCode,
      details: `${parsed.data.type}: ${parsed.data.summary}`,
      ipAddress: req.ip
    });
  }

  res.status(201).json(record);
});

router.get('/work-orders', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const workOrders = await prisma.workOrder.findMany({
    where: stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {},
    include: {
      station: { select: { code: true, name: true } },
      asset: { select: { assetCode: true, name: true, category: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(workOrders);
});

const woSchema = z.object({
  stationCode: z.enum(['MAITRI', 'BHARATI']),
  assetId: z.string(),
  title: z.string().min(4),
  description: z.string().min(4),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  assignedTo: z.string().min(2),
  dueDate: z.string()
});

router.post('/work-orders', requireAuth, requirePermission('manage_work_orders'), async (req: AuthRequest, res) => {
  const parsed = woSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid work order payload' });
    return;
  }

  const station = await prisma.station.findUnique({ where: { code: parsed.data.stationCode } });
  if (!station) {
    res.status(404).json({ error: 'Station not found' });
    return;
  }

  const woCode = `WO-${parsed.data.stationCode.slice(0, 3)}-${Math.floor(200 + Math.random() * 799)}`;
  const created = await prisma.workOrder.create({
    data: {
      woCode,
      stationId: station.id,
      assetId: parsed.data.assetId,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      assignedTo: parsed.data.assignedTo,
      dueDate: new Date(parsed.data.dueDate),
      status: 'OPEN'
    },
    include: {
      station: { select: { code: true, name: true } },
      asset: { select: { assetCode: true, name: true, category: true } }
    }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'CREATE_WORK_ORDER',
      resource: created.woCode,
      details: `Created work order: ${created.title}`,
      ipAddress: req.ip
    });
  }

  res.status(201).json(created);
});

router.patch('/work-orders/:id', requireAuth, requirePermission('manage_work_orders'), async (req: AuthRequest, res) => {
  const statusSchema = z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'DEFERRED']) });
  const parsed = statusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }

  const updated = await prisma.workOrder.update({
    where: { id: String(req.params.id) },
    data: {
      status: parsed.data.status,
      completedAt: parsed.data.status === 'COMPLETED' ? new Date() : null
    },
    include: {
      station: { select: { code: true, name: true } },
      asset: { select: { assetCode: true, name: true, category: true } }
    }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'UPDATE_WORK_ORDER',
      resource: updated.woCode,
      details: `Changed work order status to ${parsed.data.status}`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

export default router;
