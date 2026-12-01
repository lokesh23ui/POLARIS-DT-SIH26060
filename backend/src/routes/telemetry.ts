import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';
import { evaluateStationAlerts } from '../services/alertEngine';
import { mqttService } from '../services/mqttService';
import { simulatorService } from '../services/simulatorService';

const router = Router();

router.get('/energy', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const limit = Math.min(100, Number(req.query.limit || 24));

  const where = stationCode
    ? { station: { code: stationCode } }
    : {};

  const records = await prisma.energyRecord.findMany({
    where,
    include: { station: { select: { code: true, name: true } } },
    orderBy: { recordedAt: 'desc' },
    take: limit
  });

  res.json(records.reverse());
});

router.get('/environment', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const limit = Math.min(100, Number(req.query.limit || 24));

  const where = stationCode
    ? { station: { code: stationCode } }
    : {};

  const records = await prisma.environmentalRecord.findMany({
    where,
    include: { station: { select: { code: true, name: true } } },
    orderBy: { recordedAt: 'desc' },
    take: limit
  });

  res.json(records.reverse());
});

router.get('/sensors', requireAuth, async (req, res) => {
  const stationCode = (req.query.station as string | undefined)?.toUpperCase();
  const sensors = await prisma.sensor.findMany({
    where: stationCode ? { station: { code: stationCode } } : {},
    include: {
      station: { select: { code: true, name: true } },
      building: { select: { code: true, name: true } }
    },
    orderBy: { sensorCode: 'asc' }
  });
  res.json(sensors);
});

const thresholdSchema = z.object({
  minThreshold: z.number(),
  maxThreshold: z.number(),
  warningLow: z.number(),
  warningHigh: z.number()
});

router.patch('/sensors/:id/thresholds', requireAuth, requirePermission('configure_thresholds'), async (req: AuthRequest, res) => {
  const parsed = thresholdSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid threshold values' });
    return;
  }

  const updated = await prisma.sensor.update({
    where: { id: String(req.params.id) },
    data: parsed.data
  });

  await evaluateStationAlerts(updated.stationId);

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'UPDATE_SENSOR_THRESHOLDS',
      resource: updated.sensorCode,
      details: `Updated demo thresholds to [${parsed.data.minThreshold}, ${parsed.data.maxThreshold}]`,
      ipAddress: req.ip
    });
  }

  res.json(updated);
});

const commandSchema = z.object({
  stationCode: z.enum(['MAITRI', 'BHARATI']),
  command: z.enum(['GENERATOR_START', 'GENERATOR_STOP', 'LOAD_SHED_NONCRITICAL', 'HEATING_BOOST']),
  confirmed: z.boolean()
});

router.post('/commands', requireAuth, requirePermission('send_commands'), async (req: AuthRequest, res) => {
  const parsed = commandSchema.safeParse(req.body);
  if (!parsed.success || !parsed.data.confirmed) {
    res.status(400).json({ error: 'Confirmed operational command payload required' });
    return;
  }

  const { stationCode, command } = parsed.data;
  if (command === 'GENERATOR_STOP') {
    await simulatorService.setGeneratorState(stationCode, false);
  } else if (command === 'GENERATOR_START') {
    await simulatorService.setGeneratorState(stationCode, true);
  } else if (command === 'LOAD_SHED_NONCRITICAL') {
    await simulatorService.injectFault(stationCode, 'RESET_NOMINAL');
  }

  mqttService.publishCommand(stationCode, {
    command,
    simulated: true,
    issuedBy: req.user?.email,
    timestamp: new Date().toISOString()
  });

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'SIMULATED_REMOTE_COMMAND',
      resource: stationCode,
      details: `Executed simulated remote command: ${command}`,
      ipAddress: req.ip
    });
  }

  res.json({
    ok: true,
    simulated: true,
    message: `Simulated command ${command} dispatched to ${stationCode} via MQTT.`
  });
});

export default router;
