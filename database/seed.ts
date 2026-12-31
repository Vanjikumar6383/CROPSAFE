/**
 * ============================================================================
 * WildGuard Development & Demo Seed Script
 * ============================================================================
 * Run via: npm run db:seed (from root or database/)
 * ============================================================================
 */

import { closePool, ensureDbReady, getDbMode } from './db';

async function seed(): Promise<void> {
  await ensureDbReady();
  console.log(
    `[WildGuard Seed] Database ready (${getDbMode()} mode) with baseline admin account, Section 9 safety precautions, and default admin_settings.`
  );
}

seed()
  .catch((err) => {
    console.error('[WildGuard Seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
