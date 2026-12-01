import { Router } from 'express';
import { z } from 'zod';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requirePermission } from '../middleware/auth';
import { simulatorService } from '../services/simulatorService';

const router = Router();

router.get('/state', requireAuth, (_req, res) => {
  res.json(simulatorService.getState());
});

router.post('/control', requireAuth, requirePermission('run_simulator'), async (req: AuthRequest, res) => {
  const schema = z.object({
    action: z.enum(['START', 'STOP', 'STEP']),
    speedMultiplier: z.union([z.literal(1), z.literal(2), z.literal(5)]).optional()
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid simulator control payload' });
    return;
  }

  if (parsed.data.speedMultiplier) {
    simulatorService.setSpeed(parsed.data.speedMultiplier);
  }
  if (parsed.data.action === 'START') simulatorService.start();
  else if (parsed.data.action === 'STOP') simulatorService.stop();
  else if (parsed.data.action === 'STEP') await simulatorService.stepAll();

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'SIMULATOR_CONTROL',
      resource: 'IOT_SIMULATOR',
      details: `Action=${parsed.data.action}, speed=${parsed.data.speedMultiplier ?? 'unchanged'}`,
      ipAddress: req.ip
    });
  }

  res.json(simulatorService.getState());
});

router.post('/inject-fault', requireAuth, requirePermission('run_simulator'), async (req: AuthRequest, res) => {
  const schema = z.object({
    stationCode: z.enum(['MAITRI', 'BHARATI']),
    fault: z.enum([
      'GENERATOR_FAILURE',
      'POWER_LOAD_SPIKE',
      'FUEL_SHORTAGE',
      'TEMP_EXCURSION',
      'WATER_PUMP_FAILURE',
      'SENSOR_DISCONNECT',
      'NETWORK_INTERRUPTION',
      'RESET_NOMINAL'
    ])
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid fault injection payload' });
    return;
  }

  await simulatorService.injectFault(parsed.data.stationCode, parsed.data.fault);

  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'SIMULATOR_FAULT_INJECTION',
      resource: parsed.data.stationCode,
      details: `Injected simulated scenario: ${parsed.data.fault}`,
      ipAddress: req.ip
    });
  }

  res.json(simulatorService.getState());
});

router.post('/override', requireAuth, requirePermission('run_simulator'), async (req: AuthRequest, res) => {
  const schema = z.object({
    stationCode: z.enum(['MAITRI', 'BHARATI']),
    sensorCode: z.string(),
    value: z.number().nullable()
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid sensor override payload' });
    return;
  }

  simulatorService.setSensorOverride(parsed.data.stationCode, parsed.data.sensorCode, parsed.data.value);
  await simulatorService.stepStation(parsed.data.stationCode);

  res.json(simulatorService.getState());
});

export default router;
