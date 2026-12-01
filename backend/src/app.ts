import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import authRoutes from './routes/auth';
import stationRoutes from './routes/stations';
import telemetryRoutes from './routes/telemetry';
import assetRoutes from './routes/assets';
import inventoryRoutes from './routes/inventory';
import alertRoutes from './routes/alerts';
import syncRoutes from './routes/sync';
import simulatorRoutes from './routes/simulator';
import analyticsRoutes from './routes/analytics';
import { prisma } from './lib/prisma';

export function createApp() {
  const app = express();

  const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin: allowedOrigin.split(',').map((o) => o.trim()),
      credentials: true
    })
  );
  app.use(helmet());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        service: 'POLARIS-DT Backend API',
        database: 'connected',
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      res.status(503).json({
        status: 'degraded',
        database: 'error',
        error: (err as Error).message
      });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/stations', stationRoutes);
  app.use('/api/telemetry', telemetryRoutes);
  app.use('/api/assets', assetRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/simulator', simulatorRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
