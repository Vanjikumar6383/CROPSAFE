/**
 * Live PostgreSQL + PostGIS Section 20 Integration Test
 *
 * Executes against a real PostgreSQL + PostGIS database when DATABASE_URL is
 * reachable (e.g., via `docker compose up -d`). When no live PostGIS server
 * is running in the environment, tests cleanly skip unless
 * WILDGUARD_REQUIRE_LIVE_DB=1 is set.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SECTION_20_POINTS } from './helpers/geo-fixture.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const require = createRequire(import.meta.url);

function loadEnv() {
  for (const filename of ['.env.local', '.env']) {
    const filePath = path.join(ROOT, filename);
    if (!fs.existsSync(filePath)) continue;
    for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!(k in process.env)) process.env[k] = v;
    }
  }
}

loadEnv();

let pgModule = null;
try {
  pgModule = require('pg');
} catch {
  pgModule = null;
}

const DATABASE_URL = process.env.DATABASE_URL;
const REQUIRE_LIVE_DB = process.env.WILDGUARD_REQUIRE_LIVE_DB === '1';

async function tryConnectPostGIS() {
  if (!pgModule || !DATABASE_URL) {
    return { available: false, reason: !pgModule ? 'pg package not installed' : 'DATABASE_URL not set' };
  }
  const pool = new pgModule.Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 2500 });
  try {
    const res = await pool.query('SELECT PostGIS_Version() AS version');
    return { available: true, pool, version: res.rows[0]?.version };
  } catch (err) {
    await pool.end().catch(() => {});
    return { available: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

const probe = await tryConnectPostGIS();
if (REQUIRE_LIVE_DB && !probe.available) {
  throw new Error(`WILDGUARD_REQUIRE_LIVE_DB=1 but PostGIS is unavailable: ${probe.reason}`);
}

const skipReason = probe.available ? false : `Live PostGIS unavailable (${probe.reason})`;

test('Live PostGIS: Section 20 10km alert radius, multi-farm closest match, deduplication, and RLS isolation', { skip: skipReason }, async () => {
  const { pool } = probe;
  const runId = crypto.randomUUID().slice(0, 8);
  const client = await pool.connect();

  try {
    // Ensure schema is initialized
    const migrationSql = fs.readFileSync(path.join(ROOT, 'database/migrations/001_init.sql'), 'utf8');
    await client.query(migrationSql);

    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.current_user_role', 'system', true)`);

    const makeEmail = (tag) => `verify-${runId}-${tag}@test.wildguard.local`;
    const makePhone = (suffix) => `99900${runId.replace(/[^0-9]/g, '').padEnd(4, '0').slice(0, 4)}${suffix}`;

    const insertUser = async (tag, phoneSuffix) => {
      const res = await client.query(
        `INSERT INTO users (full_name, email, phone, password_hash, village, district, state, pincode, role, is_verified, is_active)
         VALUES ($1, $2, $3, $4, 'TestVillage', 'TestDistrict', 'TestState', '641001', 'farmer', TRUE, TRUE)
         RETURNING id`,
        [`Farmer ${tag}`, makeEmail(tag), makePhone(phoneSuffix), '$2a$12$testplaceholderhashfortestingonly']
      );
      return res.rows[0].id;
    };

    const farmerA = await insertUser('A', '1');
    const farmerB = await insertUser('B', '2');
    const farmerC = await insertUser('C', '3');
    const farmerD = await insertUser('D', '4');
    const farmerE = await insertUser('E', '5');

    const insertFarm = async (userId, name, pt, isPrimary) => {
      await client.query(
        `INSERT INTO farms (user_id, farm_name, latitude, longitude, location, location_consent, is_primary)
         VALUES ($1, $2, $3, $4, ST_SetSRID(ST_MakePoint($4, $3), 4326)::geography, TRUE, $5)`,
        [userId, name, pt.latitude, pt.longitude, isPrimary]
      );
    };

    await insertFarm(farmerA, 'Farm A', SECTION_20_POINTS.farmerA, true);
    await insertFarm(farmerB, 'Farm B (3km)', SECTION_20_POINTS.farmerB, true);
    await insertFarm(farmerC, 'Farm C (8km)', SECTION_20_POINTS.farmerC, true);
    await insertFarm(farmerD, 'Farm D (12km)', SECTION_20_POINTS.farmerD, true);
    await insertFarm(farmerE, 'Farm E Far (11.5km)', SECTION_20_POINTS.farmerE_far, true);
    await insertFarm(farmerE, 'Farm E Near (1.5km)', SECTION_20_POINTS.farmerE_near, false);

    // Insert Elephant sighting by Farmer A
    const reportRes = await client.query(
      `INSERT INTO wildlife_reports (
         reporter_id, animal_type, animal_count, latitude, longitude, location,
         location_name, village, status, expires_at
       )
       VALUES (
         $1, 'Elephant', 2, $2, $3, ST_SetSRID(ST_MakePoint($3, $2), 4326)::geography,
         'North Boundary Field', 'TestVillage', 'Unverified', NOW() + INTERVAL '24 hours'
       )
       RETURNING id`,
      [farmerA, SECTION_20_POINTS.farmerA.latitude, SECTION_20_POINTS.farmerA.longitude]
    );
    const reportId = reportRes.rows[0].id;

    // PostGIS 10 km query with DISTINCT ON (f.user_id) choosing closest farm
    const matches = await client.query(
      `SELECT DISTINCT ON (f.user_id)
         f.user_id,
         f.id AS farm_id,
         f.farm_name,
         ROUND((ST_Distance(f.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) / 1000.0)::numeric, 2) AS distance_km
       FROM farms f
       JOIN users u ON u.id = f.user_id
       WHERE u.is_active = TRUE
         AND f.user_id <> $3
         AND f.user_id = ANY($4::uuid[])
         AND ST_DWithin(f.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, 10000)
       ORDER BY f.user_id, ST_Distance(f.location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) ASC`,
      [
        SECTION_20_POINTS.farmerA.longitude,
        SECTION_20_POINTS.farmerA.latitude,
        farmerA,
        [farmerA, farmerB, farmerC, farmerD, farmerE],
      ]
    );

    const matchedUsers = new Map(matches.rows.map((r) => [r.user_id, r]));
    assert.equal(matchedUsers.size, 3, 'Exactly Farmer B, C, and E should match within 10 km');
    assert.ok(matchedUsers.has(farmerB), 'Farmer B (3 km) must match');
    assert.ok(matchedUsers.has(farmerC), 'Farmer C (8 km) must match');
    assert.ok(matchedUsers.has(farmerE), 'Farmer E (1.5 km near farm) must match');
    assert.ok(!matchedUsers.has(farmerD), 'Farmer D (12 km) must NOT match');

    assert.ok(Math.abs(Number(matchedUsers.get(farmerB).distance_km) - 3.0) <= 0.1);
    assert.ok(Math.abs(Number(matchedUsers.get(farmerC).distance_km) - 8.0) <= 0.1);
    assert.ok(Math.abs(Number(matchedUsers.get(farmerE).distance_km) - 1.5) <= 0.1);
    assert.equal(matchedUsers.get(farmerE).farm_name, 'Farm E Near (1.5km)');

    // Test deduplication constraint on notifications
    for (const row of matches.rows) {
      const dist = Number(row.distance_km);
      const risk = dist <= 2 ? 'HIGH' : dist <= 5 ? 'MEDIUM' : 'LOW';
      await client.query(
        `INSERT INTO notifications (user_id, report_id, notification_type, risk_level, distance_km, message, push_status)
         VALUES ($1, $2, 'wildlife_alert', $3, $4, 'Test Elephant Alert', 'failed')
         ON CONFLICT (user_id, report_id, notification_type) DO NOTHING`,
        [row.user_id, reportId, risk, dist]
      );
      // Attempt duplicate insert
      await client.query(
        `INSERT INTO notifications (user_id, report_id, notification_type, risk_level, distance_km, message, push_status)
         VALUES ($1, $2, 'wildlife_alert', $3, $4, 'Duplicate Elephant Alert', 'sent')
         ON CONFLICT (user_id, report_id, notification_type) DO NOTHING`,
        [row.user_id, reportId, risk, dist]
      );
    }

    const notifCount = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM notifications WHERE report_id = $1`,
      [reportId]
    );
    assert.equal(notifCount.rows[0].cnt, 3, 'Must create zero duplicate notifications');

    // Community confirmation by Farmer B
    await client.query(
      `INSERT INTO report_confirmations (report_id, user_id, confirmation_type)
       VALUES ($1, $2, 'still_present')`,
      [reportId, farmerB]
    );
    await client.query(
      `UPDATE wildlife_reports SET status = 'Community Confirmed' WHERE id = $1`,
      [reportId]
    );

    const statusCheck = await client.query(`SELECT status FROM wildlife_reports WHERE id = $1`, [reportId]);
    assert.equal(statusCheck.rows[0].status, 'Community Confirmed');

    // Verify RLS prevents Farmer B from seeing Farmer A's farm coordinates
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [farmerB]);
    await client.query(`SELECT set_config('app.current_user_role', 'farmer', true)`);
    const rlsFarms = await client.query(`SELECT user_id FROM farms WHERE user_id = $1`, [farmerA]);
    assert.equal(rlsFarms.rows.length, 0, 'RLS must block Farmer B from reading Farmer A farms');

    await client.query('ROLLBACK');
  } finally {
    client.release();
    await pool.end();
  }
});
