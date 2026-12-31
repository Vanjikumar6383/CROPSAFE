import { Router } from 'express';
import { ensureDbReady, getDbMode, queryOne } from '@/lib/db';
import { asyncHandler } from '@/middleware/auth';

const router = Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    try {
      const mode = await ensureDbReady();
      await queryOne('SELECT 1 AS ok');

      let postgisVersion = 'pglite-compat';
      if (mode === 'postgres') {
        const pgRow = await queryOne<{ postgis_version: string }>(
          `SELECT PostGIS_Version() AS postgis_version`
        );
        postgisVersion = pgRow?.postgis_version ?? 'unknown';
      }

      res.status(200).json({
        status: 'ok',
        service: 'wildguard-backend',
        database: 'connected',
        db_mode: getDbMode(),
        postgis: postgisVersion,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Database check failed';
      res.status(503).json({
        status: 'degraded',
        service: 'wildguard-backend',
        database: 'disconnected',
        db_mode: getDbMode(),
        error: message,
        timestamp: new Date().toISOString(),
      });
    }
  })
);

export default router;
