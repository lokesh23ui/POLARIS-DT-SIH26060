import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';
import { evaluateStationAlerts } from '../services/alertEngine';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const severity = req.query.severity as string | undefined;
  const status = req.query.status as string | undefined;

  const alerts = await prisma.alert.findMany({
    where: {
      ...(stationCode && stationCode !== 'ALL' ? { station: { code: stationCode } } : {}),
      ...(severity && severity !== 'ALL' ? { severity } : {}),
      ...(status && status !== 'ALL' ? { status } : {})
    },
    include: {
      station: { select: { code: true, name: true } },
      building: { select: { code: true, name: true } },
      asset: { select: { assetCode: true, name: true } },
      sensor: { select: { sensorCode: true, name: true } }
    },
    orderBy: [{ status: 'asc' }, { createdAt: 'desc' }]
  });

  res.json(alerts);
});

router.post('/:id/acknowledge', requireAuth, requirePermission('acknowledge_alerts'), async (req: AuthRequest, res) => {
  const updated = await prisma.alert.update({
    where: { id: String(req.params.id) },
    data: {
      status: 'ACKNOWLEDGED',
      acknowledgedBy: req.user?.name || 'Operator',
      acknowledgedAt: new Date()
    },
    include: { station: { select: { code: true, name: true } } }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'ACKNOWLEDGE_ALERT',
      resource: updated.alertCode,
      details: `Acknowledged alert: ${updated.title}`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

router.post('/:id/assign', requireAuth, requirePermission('acknowledge_alerts'), async (req: AuthRequest, res) => {
  const schema = z.object({ assignedTo: z.string().min(2) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Assigned technician name required' });
    return;
  }

  const updated = await prisma.alert.update({
    where: { id: String(req.params.id) },
    data: { assignedTo: parsed.data.assignedTo },
    include: { station: { select: { code: true, name: true } } }
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'ASSIGN_ALERT',
      resource: updated.alertCode,
      details: `Assigned to ${parsed.data.assignedTo}`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

router.post('/:id/resolve', requireAuth, requirePermission('resolve_alerts'), async (req: AuthRequest, res) => {
  const updated = await prisma.alert.update({
    where: { id: String(req.params.id) },
    data: {
      status: 'RESOLVED',
      resolvedBy: req.user?.name || 'Engineer',
      resolvedAt: new Date()
    },
    include: { station: { select: { code: true, name: true } } }
  });

  await evaluateStationAlerts(updated.stationId);

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'RESOLVE_ALERT',
      resource: updated.alertCode,
      details: `Resolved alert: ${updated.title}`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

export default router;
