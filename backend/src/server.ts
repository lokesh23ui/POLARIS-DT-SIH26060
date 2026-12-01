import 'dotenv/config';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app';
import { mqttService } from './services/mqttService';
import { simulatorService } from './services/simulatorService';

async function bootstrap() {
  const app = createApp();
  const server = http.createServer(app);

  const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigin.split(',').map((o) => o.trim()),
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    socket.emit('simulator:state', simulatorService.getState());
  });

  await mqttService.start();
  simulatorService.init(io);

  const port = Number(process.env.PORT || 4000);
  server.listen(port, () => {
    console.log(`[POLARIS-DT] Backend API & WebSocket server running on http://localhost:${port}`);
  });

  const shutdown = async () => {
    simulatorService.stop();
    await mqttService.stop();
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[POLARIS-DT] Fatal startup error:', err);
  process.exit(1);
});
