import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { recordAudit } from '../lib/audit';
import { AuthRequest, requireAuth, requireRoles, signToken } from '../middleware/auth';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4)
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid login payload' });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email.toLowerCase().trim() },
    include: { role: true }
  });

  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    await recordAudit({
      userId: user.id,
      userEmail: user.email,
      role: user.role.name,
      action: 'LOGIN_FAILED',
      resource: 'AUTH',
      details: 'Failed password verification',
      ipAddress: req.ip
    });
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const permissions = JSON.parse(user.role.permissions) as string[];
  const authUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role.name,
    permissions,
    stationScope: user.stationScope
  };

  const token = signToken(authUser);
  await recordAudit({
    userId: user.id,
    userEmail: user.email,
    role: user.role.name,
    action: 'LOGIN_SUCCESS',
    resource: 'AUTH',
    details: 'Authenticated into POLARIS-DT operations console',
    ipAddress: req.ip
  });

  res.json({ token, user: authUser });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  res.json({ user: req.user });
});

router.post('/logout', requireAuth, async (req: AuthRequest, res) => {
  if (req.user) {
    await recordAudit({
      userId: req.user.id,
      userEmail: req.user.email,
      role: req.user.role,
      action: 'LOGOUT',
      resource: 'AUTH',
      details: 'User logged out',
      ipAddress: req.ip
    });
  }
  res.json({ message: 'Logged out' });
});

router.get('/users', requireAuth, requireRoles('Administrator', 'Operations Manager'), async (_req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      name: true,
      stationScope: true,
      isActive: true,
      createdAt: true,
      role: { select: { name: true, description: true, permissions: true } }
    },
    orderBy: { createdAt: 'asc' }
  });
  res.json(users);
});

router.get('/roles', requireAuth, async (_req, res) => {
  const roles = await prisma.role.findMany({ orderBy: { name: 'asc' } });
  res.json(roles);
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(4),
  newPassword: z.string().min(8)
});

router.post('/change-password', requireAuth, async (req: AuthRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }

  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Current password and new password (min 8 chars) required' });
    return;
  }

  const dbUser = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!dbUser) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const valid = await bcrypt.compare(parsed.data.currentPassword, dbUser.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Current password is incorrect' });
    return;
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: dbUser.id },
    data: { passwordHash: newHash }
  });

  await recordAudit({
    userId: req.user.id,
    userEmail: req.user.email,
    role: req.user.role,
    action: 'PASSWORD_CHANGED',
    resource: 'AUTH',
    details: 'User rotated account password',
    ipAddress: req.ip
  });

  res.json({ ok: true, message: 'Password updated successfully' });
});

export default router;
