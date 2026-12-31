import test from 'node:test';
import assert from 'node:assert/strict';
import type { PoolClient } from 'pg';
import webpush from 'web-push';
import {
  haversineDistanceKm,
  findNearbyFarmsForSighting,
  findNearbySightingsForUser,
  detectDuplicateSighting,
} from '@/lib/geo';
import { assessProximityRisk, DEFAULT_ADMIN_SETTINGS } from '@/lib/risk';
import { sendWebPushNotification } from '@/lib/push';
import {
  subscribeUserEvents,
  emitToUser,
  broadcastToConnectedUsers,
} from '@/lib/realtime';
import { isHttpsRequest, normalizePhoneDigits } from '@/lib/auth';
import { SECTION_20_POINTS } from './helpers/geo-fixture.mjs';

test('geo: haversineDistanceKm matches Section 20 distances (3 km, 8 km, 12 km)', () => {
  const { farmerA, farmerB, farmerC, farmerD } = SECTION_20_POINTS;
  const dB = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerB.latitude, farmerB.longitude);
  const dC = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerC.latitude, farmerC.longitude);
  const dD = haversineDistanceKm(farmerA.latitude, farmerA.longitude, farmerD.latitude, farmerD.longitude);

  assert.ok(Math.abs(dB - 3.0) <= 0.02, `Expected 3 km, got ${dB}`);
  assert.ok(Math.abs(dC - 8.0) <= 0.02, `Expected 8 km, got ${dC}`);
  assert.ok(Math.abs(dD - 12.0) <= 0.02, `Expected 12 km, got ${dD}`);
});

test('geo: findNearbyFarmsForSighting issues PostGIS ST_DWithin(..., 10000) + DISTINCT ON (f.user_id)', async () => {
  const captured: Array<{ sql: string; params: unknown[] }> = [];
  const fakeClient = {
    async query(sql: string, params: unknown[] = []) {
      captured.push({ sql, params });
      return {
        rows: [
          {
            user_id: 'user-b',
            full_name: 'Farmer B',
            phone: '+919999999902',
            preferred_language: 'en',
            push_enabled: true,
            push_subscription: { endpoint: 'https://push.example/b', keys: { p256dh: 'k', auth: 'a' } },
            farm_id: 'farm-b',
            farm_name: 'Farm B',
            distance_km: 3.0,
          },
          {
            user_id: 'user-c',
            full_name: 'Farmer C',
            phone: '+919999999903',
            preferred_language: 'en',
            push_enabled: false,
            push_subscription: null,
            farm_id: 'farm-c',
            farm_name: 'Farm C',
            distance_km: 8.0,
          },
          {
            user_id: 'user-e',
            full_name: 'Farmer E',
            phone: '+919999999905',
            preferred_language: 'en',
            push_enabled: false,
            push_subscription: null,
            farm_id: 'farm-e-near',
            farm_name: 'Farm E Near',
            distance_km: 1.5,
          },
        ],
      };
    },
  } as unknown as PoolClient;

  const matches = await findNearbyFarmsForSighting(
    fakeClient,
    SECTION_20_POINTS.farmerA.latitude,
    SECTION_20_POINTS.farmerA.longitude,
    10,
    'user-a'
  );

  assert.equal(captured.length, 1);
  const { sql, params } = captured[0];
  assert.match(sql, /DISTINCT ON \(f\.user_id\)/i);
  assert.match(sql, /ST_DWithin\(/i);
  assert.match(sql, /ST_Distance\(/i);
  assert.match(sql, /f\.location_consent = TRUE/i);
  assert.match(sql, /u\.is_active = TRUE/i);
  assert.equal(params[0], SECTION_20_POINTS.farmerA.longitude);
  assert.equal(params[1], SECTION_20_POINTS.farmerA.latitude);
  assert.equal(params[2], 10000);
  assert.equal(params[3], 'user-a');

  assert.equal(matches.length, 3);
  assert.equal(matches[0].distance_km, 3.0);
  assert.equal(matches[1].distance_km, 8.0);
  assert.equal(matches[2].distance_km, 1.5);
});

test('geo: findNearbySightingsForUser excludes expired reports and uses ST_DWithin', async () => {
  const captured: Array<{ sql: string; params: unknown[] }> = [];
  const fakeClient = {
    async query(sql: string, params: unknown[] = []) {
      captured.push({ sql, params });
      return { rows: [] };
    },
  } as unknown as PoolClient;

  await findNearbySightingsForUser(fakeClient, 'user-b', 10);
  assert.equal(captured.length, 1);
  assert.match(captured[0].sql, /wr\.expires_at > NOW\(\)/i);
  assert.match(captured[0].sql, /wr\.status IN \('Unverified', 'Community Confirmed'\)/i);
  assert.match(captured[0].sql, /ST_DWithin\(f\.location, wr\.location, \$2\)/i);
  assert.equal(captured[0].params[1], 10000);
});

test('geo: detectDuplicateSighting queries active reports within 500m and 30min', async () => {
  const captured: Array<{ sql: string; params: unknown[] }> = [];
  const fakeClient = {
    async query(sql: string, params: unknown[] = []) {
      captured.push({ sql, params });
      return { rows: [] };
    },
  } as unknown as PoolClient;

  const dup = await detectDuplicateSighting(fakeClient, {
    animalType: 'Elephant',
    latitude: 11.6643,
    longitude: 76.2711,
  });

  assert.equal(dup, null);
  assert.equal(captured.length, 1);
  assert.match(captured[0].sql, /ST_DWithin\(/i);
  assert.equal(captured[0].params[2], 'Elephant');
  assert.equal(captured[0].params[3], 30);
  assert.equal(captured[0].params[4], 500);
});

test('risk: Section 20 proximity tiers, escalation, age downgrade, and non-prediction framing', () => {
  const now = new Date();

  const at1_5 = assessProximityRisk({
    distanceKm: 1.5,
    animalType: 'Elephant',
    animalCount: 1,
    recurringCount: 0,
    reportedAt: now,
    status: 'Unverified',
  });
  assert.equal(at1_5.risk_level, 'HIGH');
  assert.match(at1_5.risk_explanation, /Unverified sighting/i);
  assert.match(at1_5.risk_explanation, /not a movement prediction/i);

  const at3_0 = assessProximityRisk({
    distanceKm: 3.0,
    animalType: 'Elephant',
    animalCount: 1,
    recurringCount: 0,
    reportedAt: now,
    status: 'Unverified',
  });
  assert.equal(at3_0.risk_level, 'MEDIUM');

  const at8_0 = assessProximityRisk({
    distanceKm: 8.0,
    animalType: 'Elephant',
    animalCount: 1,
    recurringCount: 0,
    reportedAt: now,
    status: 'Unverified',
  });
  assert.equal(at8_0.risk_level, 'LOW');

  // Escalation when large elephant herd + recurring sightings co-occur at 3 km
  const escalated = assessProximityRisk({
    distanceKm: 3.0,
    animalType: 'Elephant',
    animalCount: 4,
    recurringCount: 3,
    reportedAt: now,
    status: 'Community Confirmed',
  });
  assert.equal(escalated.risk_level, 'HIGH');

  // Configurable thresholds override defaults
  const custom = assessProximityRisk({
    distanceKm: 3.5,
    animalType: 'Deer',
    animalCount: 1,
    recurringCount: 0,
    reportedAt: now,
    status: 'Unverified',
    thresholds: {
      ...DEFAULT_ADMIN_SETTINGS.risk_thresholds,
      high_max_km: 4,
    },
  });
  assert.equal(custom.risk_level, 'HIGH');
});

test('push: graceful failure retains in-app notification without throwing', async () => {
  const skipped = await sendWebPushNotification(null, {
    title: 'Test',
    body: 'Body',
    url: '/alerts',
  });
  assert.equal(skipped.status, 'skipped');

  const origPub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const origPriv = process.env.VAPID_PRIVATE_KEY;
  const origSend = webpush.sendNotification;
  const origSetVapid = webpush.setVapidDetails;

  try {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = 'test-pub-key';
    process.env.VAPID_PRIVATE_KEY = 'test-priv-key';
    (webpush as unknown as { setVapidDetails: () => void }).setVapidDetails = () => {};
    (webpush as unknown as { sendNotification: () => Promise<void> }).sendNotification = async () => {
      throw new Error('410 Gone: Push subscription expired');
    };

    const failed = await sendWebPushNotification(
      { endpoint: 'https://push.example/sub', keys: { p256dh: 'p', auth: 'a' } },
      { title: 'WILDLIFE ALERT', body: 'Elephant 3km away', url: '/alerts' }
    );
    assert.equal(failed.status, 'failed');
    assert.match(failed.error ?? '', /410 Gone/i);

    (webpush as unknown as { sendNotification: () => Promise<void> }).sendNotification = async () => {};
    const sent = await sendWebPushNotification(
      { endpoint: 'https://push.example/sub', keys: { p256dh: 'p', auth: 'a' } },
      { title: 'WILDLIFE ALERT', body: 'Elephant 3km away', url: '/alerts' }
    );
    assert.equal(sent.status, 'sent');
  } finally {
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY = origPub;
    process.env.VAPID_PRIVATE_KEY = origPriv;
    webpush.sendNotification = origSend;
    webpush.setVapidDetails = origSetVapid;
  }
});

test('realtime: SSE pub/sub delivers events to target user and cleans up on unsubscribe', () => {
  const userBEvents: string[] = [];
  const userCEvents: string[] = [];

  const unsubB = subscribeUserEvents('user-b', (ev) => userBEvents.push(ev.type));
  const unsubC = subscribeUserEvents('user-c', (ev) => userCEvents.push(ev.type));

  emitToUser('user-b', {
    type: 'heartbeat',
    payload: { ts: '2026-12-30T00:00:00Z' },
  });
  assert.equal(userBEvents.length, 1);
  assert.equal(userCEvents.length, 0);

  broadcastToConnectedUsers({
    type: 'report:updated',
    payload: { report_id: 'r1', status: 'Community Confirmed' },
  });
  assert.equal(userBEvents.length, 2);
  assert.equal(userCEvents.length, 1);

  unsubB();
  emitToUser('user-b', {
    type: 'heartbeat',
    payload: { ts: '2026-12-30T00:01:00Z' },
  });
  assert.equal(userBEvents.length, 2);
  unsubC();
});

test('auth helpers: normalizePhoneDigits & isHttpsRequest allow localhost HTTP cookies', () => {
  const n1 = normalizePhoneDigits('+91 63834-19572');
  const n2 = normalizePhoneDigits('6383419572');
  assert.equal(n1.last10, '6383419572');
  assert.equal(n2.last10, '6383419572');

  const httpReq = {
    headers: {},
    secure: false,
    protocol: 'http',
  } as unknown as Parameters<typeof isHttpsRequest>[0];
  assert.equal(isHttpsRequest(httpReq), false);

  const httpsReq = {
    headers: { 'x-forwarded-proto': 'https' },
    secure: false,
    protocol: 'http',
  } as unknown as Parameters<typeof isHttpsRequest>[0];
  assert.equal(isHttpsRequest(httpsReq), true);
});
