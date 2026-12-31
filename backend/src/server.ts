import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import dotenv from 'dotenv';
import express, { type Express } from 'express';
import { ensureDbReady } from '@/lib/db';
import { errorHandler, requireAuth } from '@/middleware/auth';
import adminRouter from '@/routes/admin';
import {
  alertsRouter,
  dashboardRouter,
  mapRouter,
  safetyRouter,
} from '@/routes/alerts';
import authRouter from '@/routes/auth';
import farmsRouter from '@/routes/farms';
import healthRouter from '@/routes/health';
import notificationsRouter from '@/routes/notifications';
import profileRouter, {
  deletePushSubscriptionHandler,
  savePushSubscriptionHandler,
} from '@/routes/profile';
import reportsRouter from '@/routes/reports';
import uploadsRouter, { getUploadsDir } from '@/routes/uploads';

dotenv.config({ path: path.resolve(__dirname, '..', '.env'), override: false });

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  app.use(
    cors({
      origin: frontendUrl,
      credentials: true,
    })
  );

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  app.use('/uploads', express.static(getUploadsDir()));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/profile', profileRouter);
  app.post('/api/push/subscribe', requireAuth, savePushSubscriptionHandler);
  app.delete('/api/push/subscribe', requireAuth, deletePushSubscriptionHandler);
  app.use('/api/farms', farmsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api/uploads', uploadsRouter);
  app.use('/api/alerts', alertsRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/map', mapRouter);
  app.use('/api/safety-precautions', safetyRouter);
  app.use('/api/safety', safetyRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/admin', adminRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({
      error: 'API endpoint not found',
      code: 'NOT_FOUND',
    });
  });

  app.use(errorHandler);

  return app;
}

export const app = createApp();

if (require.main === module) {
  const port = Number(process.env.PORT || 4000);
  ensureDbReady()
    .then(() => {
      app.listen(port, () => {
        console.log(`[WildGuard Backend] Express server listening on http://127.0.0.1:${port}`);
      });
    })
    .catch((err) => {
      console.error('[WildGuard Backend] Failed to initialize database:', err);
      process.exit(1);
    });
}

export default app;
