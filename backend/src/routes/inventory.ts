import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';
import { evaluateInventoryAlerts } from '../services/alertEngine';

const router = Router();

function computeStockStatus(quantity: number, minThreshold: number, criticalThreshold: number, expiryDate: Date | null): string {
  if (expiryDate && expiryDate.getTime() < Date.now()) {
    return 'EXPIRED';
  }
  if (quantity <= criticalThreshold) {
    return 'CRITICAL';
  }
  if (quantity <= minThreshold) {
    return 'LOW STOCK';
  }
  return 'NORMAL';
}

router.get('/', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const category = req.query.category as string | undefined;

  const items = await prisma.inventoryItem.findMany({
    where: {
      ...(stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {}),
      ...(category && category !== 'ALL' ? { category } : {})
    },
    include: {
      station: { select: { code: true, name: true } },
      transactions: { orderBy: { createdAt: 'desc' }, take: 5 }
    },
    orderBy: [{ status: 'asc' }, { sku: 'asc' }]
  });

  const withForecast = items.map((item) => {
    const daysRemaining =
      item.dailyConsumption > 0 ? Math.max(0, Math.round(item.quantity / item.dailyConsumption)) : 999;
    return {
      ...item,
      estimatedDaysRemaining: daysRemaining,
      forecastDisclaimer: 'Estimate derived from configurable demo consumption rate'
    };
  });

  res.json(withForecast);
});

const txSchema = z.object({
  type: z.enum(['IN', 'OUT', 'ADJUST']),
  quantity: z.number().positive(),
  reason: z.string().min(3)
});

router.post('/:id/transaction', requireAuth, requirePermission('manage_inventory'), async (req: AuthRequest, res) => {
  const parsed = txSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid transaction payload' });
    return;
  }

  const item = await prisma.inventoryItem.findUnique({ where: { id: String(req.params.id) } });
  if (!item) {
    res.status(404).json({ error: 'Inventory item not found' });
    return;
  }

  let newQty = item.quantity;
  if (parsed.data.type === 'IN') newQty += parsed.data.quantity;
  else if (parsed.data.type === 'OUT') newQty = Math.max(0, item.quantity - parsed.data.quantity);
  else newQty = parsed.data.quantity;

  const newStatus = computeStockStatus(newQty, item.minThreshold, item.criticalThreshold, item.expiryDate);

  const [updated] = await Promise.all([
    prisma.inventoryItem.update({
      where: { id: item.id },
      data: { quantity: Number(newQty.toFixed(2)), status: newStatus }
    }),
    prisma.inventoryTransaction.create({
      data: {
        itemId: item.id,
        stationId: item.stationId,
        type: parsed.data.type,
        quantity: parsed.data.quantity,
        reason: parsed.data.reason,
        performedBy: req.user?.name || 'System'
      }
    })
  ]);

  await evaluateInventoryAlerts(item.stationId);

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'INVENTORY_TRANSACTION',
      resource: item.sku,
      details: `${parsed.data.type} ${parsed.data.quantity} ${item.unit} (${parsed.data.reason})`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

router.get('/resupply', requireAuth, async (_req, res) => {
  const reqs = await prisma.resupplyRequest.findMany({
    include: {
      station: { select: { code: true, name: true } },
      item: { select: { sku: true, name: true, unit: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(reqs);
});

const resupplySchema = z.object({
  itemId: z.string(),
  requestedQty: z.number().positive(),
  priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT'])
});

router.post('/resupply', requireAuth, requirePermission('create_resupply'), async (req: AuthRequest, res) => {
  const parsed = resupplySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid resupply request' });
    return;
  }

  const item = await prisma.inventoryItem.findUnique({
    where: { id: parsed.data.itemId },
    include: { station: true }
  });
  if (!item) {
    res.status(404).json({ error: 'Item not found' });
    return;
  }

  const requestCode = `RES-${item.station.code.slice(0, 3)}-${Math.floor(1000 + Math.random() * 8999)}`;
  const created = await prisma.resupplyRequest.create({
    data: {
      requestCode,
      stationId: item.stationId,
      itemId: item.id,
      requestedQty: parsed.data.requestedQty,
      priority: parsed.data.priority,
      status: 'PENDING',
      shipmentRef: `SHIP-POL-${Math.floor(100 + Math.random() * 899)}`,
      eta: new Date(Date.now() + 21 * 86400000),
      requestedBy: req.user?.name || 'Logistics'
    },
    include: {
      station: { select: { code: true, name: true } },
      item: { select: { sku: true, name: true, unit: true } }
    }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'CREATE_RESUPPLY_REQUEST',
      resource: created.requestCode,
      details: `Requested ${parsed.data.requestedQty} ${item.unit} of ${item.name}`,
      ipAddress: req.ip
    });
  }

  res.status(201).json(created);
});

router.patch('/resupply/:id', requireAuth, requirePermission('create_resupply'), async (req: AuthRequest, res) => {
  const schema = z.object({ status: z.enum(['PENDING', 'APPROVED', 'IN_TRANSIT', 'DELIVERED']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid resupply status' });
    return;
  }

  const updated = await prisma.resupplyRequest.update({
    where: { id: String(req.params.id) },
    data: { status: parsed.data.status },
    include: {
      station: { select: { code: true, name: true } },
      item: { select: { sku: true, name: true, unit: true } }
    }
  });

  if (parsed.data.status === 'DELIVERED') {
    const item = await prisma.inventoryItem.findUnique({ where: { id: updated.itemId } });
    if (item) {
      const nextQty = item.quantity + updated.requestedQty;
      await prisma.inventoryItem.update({
        where: { id: item.id },
        data: {
          quantity: nextQty,
          status: computeStockStatus(nextQty, item.minThreshold, item.criticalThreshold, item.expiryDate)
        }
      });
    }
  }

  res.json(updated);
});

export default router;
