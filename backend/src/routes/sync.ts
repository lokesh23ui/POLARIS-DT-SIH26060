import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';
import { simulatorService } from '../services/simulatorService';

const router = Router();

router.get('/events', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const events = await prisma.syncEvent.findMany({
    where: stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {},
    include: { station: { select: { code: true, name: true } } },
    orderBy: { createdAt: 'desc' },
    take: 100
  });
  res.json(events);
});

const batchSchema = z.object({
  events: z.array(
    z.object({
      eventId: z.string().min(6),
      stationCode: z.enum(['MAITRI', 'BHARATI']),
      entityType: z.string(),
      payload: z.record(z.unknown()),
      clientTimestamp: z.string(),
      forceConflict: z.boolean().optional()
    })
  )
});

router.post('/batch', requireAuth, requirePermission('sync_manage'), async (req: AuthRequest, res) => {
  const parsed = batchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid sync batch payload' });
    return;
  }

  const results: Array<{ eventId: string; status: string; note?: string }> = [];

  for (const item of parsed.data.events) {
    const existing = await prisma.syncEvent.findUnique({ where: { eventId: item.eventId } });
    if (existing) {
      results.push({
        eventId: item.eventId,
        status: 'DUPLICATE_SKIPPED',
        note: 'Event ID already processed; duplicate prevented'
      });
      continue;
    }

    const station = await prisma.station.findUnique({ where: { code: item.stationCode } });
    if (!station) {
      results.push({ eventId: item.eventId, status: 'FAILED', note: 'Station not found' });
      continue;
    }

    const clientTs = new Date(item.clientTimestamp);
    const isConflict = item.forceConflict || clientTs.getTime() < station.lastSyncAt.getTime() - 3600 * 1000 * 12;

    if (isConflict) {
      await prisma.syncEvent.create({
        data: {
          eventId: item.eventId,
          stationId: station.id,
          source: 'CLIENT_OFFLINE',
          entityType: item.entityType,
          payloadJson: JSON.stringify(item.payload),
          status: 'CONFLICT',
          conflictNote: 'Client timestamp predates newer authoritative server state. Operator resolution required.',
          clientTimestamp: clientTs
        }
      });
      results.push({ eventId: item.eventId, status: 'CONFLICT', note: 'Timestamp conflict flagged' });
      continue;
    }

    // Apply supported offline actions on sync
    if (item.entityType === 'WORK_ORDER_DRAFT' && typeof item.payload.assetId === 'string') {
      await prisma.workOrder.create({
        data: {
          woCode: `WO-OFF-${Math.floor(100 + Math.random() * 899)}`,
          stationId: station.id,
          assetId: item.payload.assetId,
          title: String(item.payload.title || 'Offline Synced Work Order'),
          description: String(item.payload.description || 'Queued offline and synchronized on reconnect'),
          priority: String(item.payload.priority || 'MEDIUM'),
          assignedTo: String(item.payload.assignedTo || req.user?.name || 'Station Engineer'),
          dueDate: new Date(Date.now() + 7 * 86400000),
          status: 'OPEN'
        }
      });
    } else if (item.entityType === 'ALERT_ACK_OFFLINE' && typeof item.payload.alertId === 'string') {
      await prisma.alert.updateMany({
        where: { id: item.payload.alertId, status: 'ACTIVE' },
        data: {
          status: 'ACKNOWLEDGED',
          acknowledgedBy: req.user?.name || 'Offline Operator',
          acknowledgedAt: clientTs
        }
      });
    }

    await prisma.syncEvent.create({
      data: {
        eventId: item.eventId,
        stationId: station.id,
        source: 'CLIENT_OFFLINE',
        entityType: item.entityType,
        payloadJson: JSON.stringify(item.payload),
        status: 'SYNCED',
        clientTimestamp: clientTs,
        syncedAt: new Date()
      }
    });

    await prisma.station.update({
      where: { id: station.id },
      data: { lastSyncAt: new Date() }
    });

    results.push({ eventId: item.eventId, status: 'SYNCED' });
  }

  res.json({
    processed: results.length,
    syncedAt: new Date().toISOString(),
    results
  });
});

router.post('/resolve-conflict/:id', requireAuth, requirePermission('sync_manage'), async (req: AuthRequest, res) => {
  const schema = z.object({ resolution: z.enum(['ACCEPT_CLIENT', 'KEEP_SERVER']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Resolution action required' });
    return;
  }

  const updated = await prisma.syncEvent.update({
    where: { id: String(req.params.id) },
    data: {
      status: 'SYNCED',
      syncedAt: new Date(),
      conflictNote: `Resolved (${parsed.data.resolution}) by ${req.user?.name || 'Operator'}`
    }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'RESOLVE_SYNC_CONFLICT',
      resource: updated.eventId,
      details: `Resolved sync conflict via ${parsed.data.resolution}`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

const connSchema = z.object({
  stationCode: z.enum(['MAITRI', 'BHARATI']),
  mode: z.enum(['NORMAL', 'LIMITED', 'HIGH_LATENCY', 'OFFLINE', 'RECONNECTING'])
});

router.post('/connectivity', requireAuth, requirePermission('sync_manage'), async (req: AuthRequest, res) => {
  const parsed = connSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid connectivity mode' });
    return;
  }

  await simulatorService.setConnectivityMode(parsed.data.stationCode, parsed.data.mode);

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'SIMULATE_CONNECTIVITY_MODE',
      resource: parsed.data.stationCode,
      details: `Set connectivity simulation mode to ${parsed.data.mode}`,
      ipAddress: req.ip
    });
  }

  res.json({ ok: true, state: simulatorService.getState() });
});

export default router;
