import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import webpush from 'web-push';
import { SESSION_COOKIE_NAME } from '@/lib/auth';
import { closePool, ensureDbReady, query } from '@/lib/db';
import { createApp } from '@/server';
import { SECTION_20_POINTS } from './helpers/geo-fixture.mjs';

function extractCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  assert.ok(match, `Expected ${SESSION_COOKIE_NAME} cookie in Set-Cookie header`);
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

async function apiJson<T = unknown>(
  baseUrl: string,
  route: string,
  options: { method?: string; body?: unknown; cookie?: string } = {}
): Promise<{ status: number; headers: Headers; data: T }> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.cookie) headers['cookie'] = options.cookie;

  const res = await fetch(`${baseUrl}${route}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json()) as T;
  return { status: res.status, headers: res.headers, data };
}

test('Express + PGlite E2E: Auth, Normalized Mobile Login, 10km Alerts, Confirmations, Privacy & Admin RBAC', async () => {
  const tempDbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wildguard-pglite-test-'));
  const prevEmbedded = process.env.USE_EMBEDDED_DB;
  const prevDbPath = process.env.EMBEDDED_DB_PATH;
  const prevPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const prevPriv = process.env.VAPID_PRIVATE_KEY;
  const origSend = webpush.sendNotification;
  const origSetVapid = webpush.setVapidDetails;

  await closePool();
  process.env.USE_EMBEDDED_DB = 'true';
  process.env.EMBEDDED_DB_PATH = tempDbDir;

  const dbMode = await ensureDbReady();
  assert.equal(dbMode, 'pglite');

  const app = createApp();
  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = (server.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health check
    const health = await apiJson<{ status: string; db_mode: string }>(baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');
    assert.equal(health.data.db_mode, 'pglite');

    // 2. Reject registration without explicit location_consent
    const badConsent = await apiJson(baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        full_name: 'Bad Consent',
        email: 'bad@test.local',
        phone: '+919000000099',
        password: 'Password123!',
        village: 'Masinagudi',
        district: 'Nilgiris',
        state: 'TN',
        pincode: '643223',
        preferred_language: 'en',
        farm: {
          farm_name: 'No Consent Farm',
          latitude: 11.66,
          longitude: 76.27,
          location_consent: false,
        },
      },
    });
    assert.equal(badConsent.status, 400);

    // 3. Register Farmer A (0 km), B (3 km), C (8 km), D (12 km), E (11.5 km)
    const registerFarmer = async (
      name: string,
      email: string,
      phone: string,
      pt: { latitude: number; longitude: number }
    ) => {
      const res = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          full_name: name,
          email,
          phone,
          password: 'Password123!',
          village: 'Masinagudi',
          district: 'Nilgiris',
          state: 'TN',
          pincode: '643223',
          preferred_language: 'en',
          farm: {
            farm_name: `${name} Primary`,
            latitude: pt.latitude,
            longitude: pt.longitude,
            location_consent: true,
          },
        }),
      });
      assert.equal(res.status, 201, `Failed registering ${name}`);
      const json = (await res.json()) as { user: { id: string; email: string } };
      return { user: json.user, cookie: extractCookie(res) };
    };

    const farmerA = await registerFarmer('Farmer A', 'a@test.local', '+919000000001', SECTION_20_POINTS.farmerA);
    const farmerB = await registerFarmer('Farmer B', 'b@test.local', '+919000000002', SECTION_20_POINTS.farmerB);
    const farmerC = await registerFarmer('Farmer C', 'c@test.local', '+919000000003', SECTION_20_POINTS.farmerC);
    const farmerD = await registerFarmer('Farmer D', 'd@test.local', '+919000000004', SECTION_20_POINTS.farmerD);
    const farmerE = await registerFarmer('Farmer E', 'e@test.local', '+919000000005', SECTION_20_POINTS.farmerE_far);

    // 4. Add closer second farm (1.5 km) for Multi-farm Farmer E
    const addFarm = await apiJson(baseUrl, '/api/farms', {
      method: 'POST',
      cookie: farmerE.cookie,
      body: {
        farm_name: 'Farmer E Near Plot',
        latitude: SECTION_20_POINTS.farmerE_near.latitude,
        longitude: SECTION_20_POINTS.farmerE_near.longitude,
        location_consent: true,
        is_primary: false,
      },
    });
    assert.equal(addFarm.status, 201);

    // 5. Login as Farmer A by email AND by normalized mobile number (without +91)
    const loginByEmail = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: 'A@TEST.LOCAL', password: 'Password123!' }),
    });
    assert.equal(loginByEmail.status, 200);

    const loginByPhone = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: '9000000001', password: 'Password123!' }),
    });
    assert.equal(loginByPhone.status, 200);
    const farmerACookie = extractCookie(loginByPhone);

    const meRes = await apiJson<{ user: { id: string; email: string }; farms: unknown[] }>(
      baseUrl,
      '/api/auth/me',
      { cookie: farmerACookie }
    );
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, 'a@test.local');
    assert.equal(meRes.data.farms.length, 1);

    // 6. Configure failing Web Push on Farmer B to verify in-app alert retention
    await query(
      `UPDATE users SET push_enabled = TRUE, push_subscription = $1::jsonb WHERE id = $2`,
      [
        JSON.stringify({
          endpoint: 'https://push.example/broken-sub',
          keys: { p256dh: 'p256dh-key', auth: 'auth-key' },
        }),
        farmerB.user.id,
      ]
    );
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'test-pub';
    process.env.VAPID_PRIVATE_KEY = 'test-priv';
    (webpush as unknown as { setVapidDetails: () => void }).setVapidDetails = () => {};
    (webpush as unknown as { sendNotification: () => Promise<void> }).sendNotification = async () => {
      throw new Error('Simulated Web Push failure');
    };

    // 7. Submit Elephant sighting as Farmer A
    const createReport = await apiJson<{
      report: { id: string; animal_type: string; status: string };
      alerts_dispatched: number;
      push_failed: number;
    }>(baseUrl, '/api/reports', {
      method: 'POST',
      cookie: farmerACookie,
      body: {
        animal_type: 'Elephant',
        animal_count: 2,
        latitude: SECTION_20_POINTS.farmerA.latitude,
        longitude: SECTION_20_POINTS.farmerA.longitude,
        location_name: 'East Paddy Boundary',
        village: 'Masinagudi',
        movement_direction: 'East',
        description: 'Two elephants spotted near boundary fence.',
      },
    });
    assert.equal(createReport.status, 201);
    assert.equal(createReport.data.alerts_dispatched, 3);
    assert.equal(createReport.data.push_failed, 1);
    const reportId = createReport.data.report.id;

    // 8. Verify 10 km radius alerts & risk tiers for Farmers B, C, D, E
    type AlertsPayload = {
      alerts: Array<{
        distance_km: number;
        risk_level: string;
        farm_name: string;
        safety_precautions: Array<{ animal_type: string }>;
      }>;
    };
    const alertsB = await apiJson<AlertsPayload>(baseUrl, '/api/alerts', { cookie: farmerB.cookie });
    const alertsC = await apiJson<AlertsPayload>(baseUrl, '/api/alerts', { cookie: farmerC.cookie });
    const alertsD = await apiJson<AlertsPayload>(baseUrl, '/api/alerts', { cookie: farmerD.cookie });
    const alertsE = await apiJson<AlertsPayload>(baseUrl, '/api/alerts', { cookie: farmerE.cookie });

    assert.equal(alertsB.data.alerts.length, 1);
    assert.ok(Math.abs(alertsB.data.alerts[0].distance_km - 3.0) <= 0.1);
    assert.equal(alertsB.data.alerts[0].risk_level, 'MEDIUM');
    assert.ok(alertsB.data.alerts[0].safety_precautions.some((p) => p.animal_type === 'Elephant'));

    assert.equal(alertsC.data.alerts.length, 1);
    assert.ok(Math.abs(alertsC.data.alerts[0].distance_km - 8.0) <= 0.1);
    assert.equal(alertsC.data.alerts[0].risk_level, 'LOW');

    assert.equal(alertsD.data.alerts.length, 0, 'Farmer D (12 km) must NOT receive alert');

    assert.equal(alertsE.data.alerts.length, 1, 'Multi-farm Farmer E receives exactly 1 alert');
    assert.equal(alertsE.data.alerts[0].farm_name, 'Farmer E Near Plot');
    assert.ok(Math.abs(alertsE.data.alerts[0].distance_km - 1.5) <= 0.1);
    assert.equal(alertsE.data.alerts[0].risk_level, 'HIGH');

    // 9. Verify Farmer B retains in-app notification despite Web Push failure
    const notifsB = await apiJson<{ notifications: Array<{ push_status: string }> }>(
      baseUrl,
      '/api/notifications',
      { cookie: farmerB.cookie }
    );
    assert.equal(notifsB.status, 200);
    assert.equal(notifsB.data.notifications.length, 1);
    assert.equal(notifsB.data.notifications[0].push_status, 'failed');

    // 10. Duplicate rapid report by Farmer A -> 409
    const dupReport = await apiJson(baseUrl, '/api/reports', {
      method: 'POST',
      cookie: farmerACookie,
      body: {
        animal_type: 'Elephant',
        animal_count: 2,
        latitude: SECTION_20_POINTS.farmerA.latitude,
        longitude: SECTION_20_POINTS.farmerA.longitude,
      },
    });
    assert.equal(dupReport.status, 409);

    // 11. Community confirmation by Farmer B -> Community Confirmed, original details untouched
    const confirm = await apiJson<{ updated_status: string; confirmations: { still_present: number } }>(
      baseUrl,
      `/api/reports/${reportId}/confirmations`,
      {
        method: 'POST',
        cookie: farmerB.cookie,
        body: { confirmation_type: 'still_present', notes: 'Heard near canal' },
      }
    );
    assert.equal(confirm.status, 201);
    assert.equal(confirm.data.updated_status, 'Community Confirmed');
    assert.equal(confirm.data.confirmations.still_present, 1);

    const detail = await apiJson<{
      report: {
        animal_type: string;
        animal_count: number;
        description: string;
        status: string;
        safety_precautions: Array<{ animal_type: string }>;
      };
      confirmations_history: unknown[];
    }>(baseUrl, `/api/reports/${reportId}`, { cookie: farmerB.cookie });
    assert.equal(detail.status, 200);
    assert.equal(detail.data.report.animal_type, 'Elephant');
    assert.equal(detail.data.report.animal_count, 2);
    assert.equal(detail.data.report.description, 'Two elephants spotted near boundary fence.');
    assert.equal(detail.data.report.status, 'Community Confirmed');
    assert.equal(detail.data.confirmations_history.length, 1);
    assert.ok(detail.data.report.safety_precautions.some((p) => p.animal_type === 'Elephant'));

    // 12. Manual coordinates & expired report filtering
    const manualReport = await apiJson<{ report: { latitude: number; longitude: number } }>(
      baseUrl,
      '/api/reports',
      {
        method: 'POST',
        cookie: farmerACookie,
        body: {
          animal_type: 'Leopard',
          animal_count: 1,
          latitude: 11.6712,
          longitude: 76.2804,
          location_name: 'Manual Pin Junction',
        },
      }
    );
    assert.equal(manualReport.status, 201);
    assert.equal(manualReport.data.report.latitude, 11.6712);
    assert.equal(manualReport.data.report.longitude, 76.2804);

    await query(
      `
      INSERT INTO wildlife_reports (
        reporter_id, animal_type, animal_count, latitude, longitude,
        location_name, village, status, reported_at, expires_at
      )
      VALUES ($1, 'Wild Boar', 3, $2, $3, 'Expired Field', 'Masinagudi', 'Unverified', NOW() - INTERVAL '48 hours', NOW() - INTERVAL '1 hour')
      `,
      [farmerA.user.id, SECTION_20_POINTS.farmerA.latitude, SECTION_20_POINTS.farmerA.longitude]
    );
    const alertsAfterExpired = await apiJson<AlertsPayload>(baseUrl, '/api/alerts', {
      cookie: farmerB.cookie,
    });
    assert.equal(alertsAfterExpired.data.alerts.length, 2, 'Expired report must not appear in alerts');

    // 13. Privacy check on /api/reports, /api/reports/:id, /api/map
    const reportsList = await apiJson(baseUrl, '/api/reports', { cookie: farmerB.cookie });
    const mapRes = await apiJson<{ user_farms: Array<{ user_id: string }> }>(baseUrl, '/api/map', {
      cookie: farmerB.cookie,
    });
    assert.equal(mapRes.data.user_farms.length, 1);
    assert.equal(mapRes.data.user_farms[0].user_id, farmerB.user.id);

    for (const payload of [reportsList.data, detail.data, mapRes.data]) {
      const serialized = JSON.stringify(payload);
      assert.doesNotMatch(serialized, /a@test\.local/);
      assert.doesNotMatch(serialized, /9000000001/);
      assert.doesNotMatch(serialized, /Farmer E Near Plot/);
    }

    // 14. Admin RBAC: 401 anon, 403 farmer, 200 seeded admin + { settings } contract
    const anonAdmin = await apiJson(baseUrl, '/api/admin/overview');
    assert.equal(anonAdmin.status, 401);

    for (const pathCheck of [
      '/api/admin/overview',
      '/api/admin/reports',
      '/api/admin/farmers',
      '/api/admin/settings',
      '/api/admin/safety-precautions',
    ]) {
      const denied = await apiJson(baseUrl, pathCheck, { cookie: farmerB.cookie });
      assert.equal(denied.status, 403, `Expected 403 on ${pathCheck} for farmer`);
    }

    const adminLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        identifier: process.env.SEED_ADMIN_EMAIL || 'admin@wildguard.local',
        password: process.env.SEED_ADMIN_PASSWORD || 'WildGuardAdmin!2026',
      }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookie(adminLogin);

    const adminOverview = await apiJson<{ stats: { total_farmers: number } }>(
      baseUrl,
      '/api/admin/overview',
      { cookie: adminCookie }
    );
    assert.equal(adminOverview.status, 200);
    assert.ok(adminOverview.data.stats.total_farmers >= 5);

    const adminSettings = await apiJson<{ settings: { risk_thresholds: unknown } }>(
      baseUrl,
      '/api/admin/settings',
      { cookie: adminCookie }
    );
    assert.equal(adminSettings.status, 200);
    assert.ok(adminSettings.data.settings?.risk_thresholds);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closePool();
    process.env.USE_EMBEDDED_DB = prevEmbedded;
    process.env.EMBEDDED_DB_PATH = prevDbPath;
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = prevPub;
    process.env.VAPID_PRIVATE_KEY = prevPriv;
    webpush.sendNotification = origSend;
    webpush.setVapidDetails = origSetVapid;
    fs.rmSync(tempDbDir, { recursive: true, force: true });
  }
});
