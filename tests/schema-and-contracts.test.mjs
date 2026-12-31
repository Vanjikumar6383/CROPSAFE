import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { haversineDistanceKm, SECTION_20_POINTS } from './helpers/geo-fixture.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function readRepoFile(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.next' || entry.name === '.pgdata') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

test('Monorepo layout: frontend/, backend/, database/ exist and stale root src/ and db/ are removed', () => {
  assert.ok(fs.existsSync(path.join(ROOT, 'frontend/package.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'backend/package.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'database/package.json')));
  assert.equal(fs.existsSync(path.join(ROOT, 'src')), false, 'Stale root src/ must not exist');
  assert.equal(fs.existsSync(path.join(ROOT, 'db')), false, 'Stale root db/ must not exist');
});

test('Section 20 geodesic fixture points match exact 0, 3, 8, 12, 1.5, 11.5 km radii', () => {
  const { farmerA, farmerB, farmerC, farmerD, farmerE_far, farmerE_near } = SECTION_20_POINTS;

  const dB = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerB.latitude, farmerB.longitude);
  const dC = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerC.latitude, farmerC.longitude);
  const dD = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerD.latitude, farmerD.longitude);
  const dENear = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerE_near.latitude, farmerE_near.longitude);
  const dEFar = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerE_far.latitude, farmerE_far.longitude);

  assert.ok(Math.abs(dB - 3.0) < 0.01, `Expected Farmer B ~3.0 km, got ${dB}`);
  assert.ok(Math.abs(dC - 8.0) < 0.01, `Expected Farmer C ~8.0 km, got ${dC}`);
  assert.ok(Math.abs(dD - 12.0) < 0.01, `Expected Farmer D ~12.0 km, got ${dD}`);
  assert.ok(Math.abs(dENear - 1.5) < 0.01, `Expected Farmer E near ~1.5 km, got ${dENear}`);
  assert.ok(Math.abs(dEFar - 11.5) < 0.01, `Expected Farmer E far ~11.5 km, got ${dEFar}`);

  assert.ok(dB <= 10.0, 'Farmer B must be within 10 km radius');
  assert.ok(dC <= 10.0, 'Farmer C must be within 10 km radius');
  assert.ok(dD > 10.0, 'Farmer D must be outside 10 km radius');
});

test('database/migrations/001_init.sql defines PostGIS, 7 tables, GIST indexes, unique alert constraint, and RLS', () => {
  const sql = readRepoFile('database/migrations/001_init.sql');

  assert.match(sql, /CREATE EXTENSION IF NOT EXISTS postgis/i);

  const requiredTables = [
    'users',
    'farms',
    'wildlife_reports',
    'notifications',
    'report_confirmations',
    'safety_precautions',
    'admin_settings',
  ];
  for (const table of requiredTables) {
    assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}\\b`, 'i'), `Missing table ${table}`);
    assert.match(sql, new RegExp(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`, 'i'), `Missing RLS on ${table}`);
  }

  assert.match(sql, /location GEOGRAPHY\(Point, 4326\) NOT NULL/i);
  assert.match(sql, /idx_farms_location_gist ON farms USING GIST \(location\)/i);
  assert.match(sql, /idx_wildlife_reports_location_gist\s+ON wildlife_reports USING GIST \(location\)/i);
  assert.match(sql, /uq_notifications_user_report_type\s+UNIQUE \(user_id, report_id, notification_type\)/i);
  assert.match(sql, /uq_report_confirmations_report_user UNIQUE \(report_id, user_id\)/i);
  assert.match(sql, /idx_farms_one_primary_per_user/i);
});

test('database/db.ts provides Section 9 safety precautions, PGlite fallback, and does not invent fake phone numbers', () => {
  const dbTs = readRepoFile('database/db.ts');
  for (const category of ['Elephant', 'Wild Boar', 'Leopard', 'General']) {
    assert.match(dbTs, new RegExp(`animal_type:\\s*'${category}'`), `Missing precautions for ${category}`);
  }
  assert.match(dbTs, /Do not approach or attempt to photograph the elephant at close range/i);
  assert.match(dbTs, /is_configured:\s*false/);
  assert.match(dbTs, /contacts:\s*\[\]/);
  assert.match(dbTs, /st_dwithin/i);
  assert.match(dbTs, /st_distance/i);
});

test('backend and frontend shared types stay synchronized and enforce privacy guarantees', () => {
  const backendTypes = readRepoFile('backend/src/types/index.ts');
  const frontendTypes = readRepoFile('frontend/src/types/index.ts');
  assert.equal(backendTypes, frontendTypes, 'backend/src/types/index.ts and frontend/src/types/index.ts must match');

  for (const species of ['Elephant', 'Wild Boar', 'Leopard', 'Deer', 'Bear', 'Monkey', 'Other']) {
    assert.match(backendTypes, new RegExp(`'${species}'`));
  }
  for (const status of ['Unverified', 'Community Confirmed', 'Resolved', 'False Report', 'Expired']) {
    assert.match(backendTypes, new RegExp(`'${status}'`));
  }
  assert.match(backendTypes, /NEVER expose reporter_phone, reporter_email/i);
  assert.doesNotMatch(backendTypes, /interface WildlifeReportPublic[\s\S]*?reporter_phone/);
  assert.doesNotMatch(backendTypes, /interface WildlifeReportPublic[\s\S]*?reporter_email/);
});

test('frontend/src/app/globals.css enforces black-dominant (#000000) / white-secondary (#FFFFFF) palette', () => {
  const css = readRepoFile('frontend/src/app/globals.css');
  assert.match(css, /--wg-bg-primary:\s*#000000/i);
  assert.match(css, /--wg-text-primary:\s*#FFFFFF/i);
  assert.match(css, /--wg-btn-primary:\s*#FFFFFF/i);
  assert.match(css, /--wg-btn-text:\s*#000000/i);
  assert.match(css, /--wg-danger:\s*#DC2626/i);
  assert.match(css, /--wg-warning:\s*#D97706/i);
});

test('Security audit: no hardcoded map API keys in tracked source, database, or .env.example files', () => {
  const dirsToScan = [
    path.join(ROOT, 'frontend/src'),
    path.join(ROOT, 'backend/src'),
    path.join(ROOT, 'database'),
  ];
  const files = [
    ...dirsToScan.flatMap((d) => walkFiles(d)),
    path.join(ROOT, '.env.example'),
  ].filter((f) => fs.existsSync(f));

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    assert.doesNotMatch(
      content,
      /cb1_5xn4_1_[A-Za-z0-9]+/,
      `Hardcoded map API key found in tracked file ${rel}`
    );
  }
});
