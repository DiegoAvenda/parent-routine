import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { toNodeHandler } from 'better-auth/node';
import { connectToMongoDB, getMongoClient } from './db.js';
import { createAuth } from './auth.js';
import { createHouseholdRouter } from './routes/household.js';
import { createRoutinesRouter } from './routes/routines.js';
import { createTodayRouter } from './routes/today.js';
import { createHistoryRouter } from './routes/history.js';
import { createPushRouter } from './routes/push.js';
import { createSyncRouter } from './routes/sync.js';
import { startScheduler, stopScheduler } from './scheduler.js';

const PORT = Number(process.env.PORT || 4000);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const LOCALHOST_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/;

async function main(): Promise<void> {
  await connectToMongoDB();
  const auth = createAuth();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const allowed = origin === CLIENT_URL || LOCALHOST_ORIGIN.test(origin);
        return callback(null, allowed);
      },
      credentials: true,
    }),
  );

  // Better Auth debe manejarse antes de express.json().
  app.all('/api/auth/*', toNodeHandler(auth));

  app.use(express.json({ limit: '200kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      pushConfigured: Boolean(
        process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY,
      ),
      time: new Date().toISOString(),
    });
  });

  app.use('/api/household', createHouseholdRouter(auth));
  app.use('/api/routines', createRoutinesRouter(auth));
  app.use('/api/today', createTodayRouter(auth));
  app.use('/api/history', createHistoryRouter(auth));
  app.use('/api/push', createPushRouter(auth));
  app.use('/api/sync', createSyncRouter(auth));

  app.use((_req, res) => {
    res.status(404).json({ error: 'No encontrado' });
  });

  app.use(
    (
      error: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      console.error('[server] Error no controlado:', error);
      if (res.headersSent) return;
      res.status(500).json({ error: 'Error interno del servidor' });
    },
  );

  const server = app.listen(PORT, () => {
    console.log(`[server] API escuchando en http://localhost:${PORT}`);
    console.log(`[server] CORS permitido para ${CLIENT_URL}`);
  });

  startScheduler();

  const shutdown = async (signal: string): Promise<void> => {
    console.log(`\n[server] ${signal} recibido, cerrando...`);
    stopScheduler();
    server.close();
    try {
      await getMongoClient().close();
    } catch {
      // ignorar errores al cerrar
    }
    process.exit(0);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

main().catch((error) => {
  console.error('[server] Error fatal al iniciar:', error);
  process.exit(1);
});
