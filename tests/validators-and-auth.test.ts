import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { registerSchema, loginSchema } from '@/lib/validators/auth';
import { createFarmSchema } from '@/lib/validators/farms';
import { createReportSchema, createConfirmationSchema } from '@/lib/validators/reports';
import { adminReportUpdateSchema, adminAnnouncementSchema } from '@/lib/validators/admin';

test('auth: bcrypt password hashing and verification', async () => {
  const hash = await hashPassword('CropSafe!2026');
  assert.notEqual(hash, 'CropSafe!2026');
  assert.equal(await verifyPassword('CropSafe!2026', hash), true);
  assert.equal(await verifyPassword('WrongPassword!', hash), false);
});

test('auth: JWT session sign and verify enforces role and rejects tampering', async () => {
  const token = await signSessionToken({
    sub: '11111111-1111-4111-8111-111111111111',
    role: 'farmer',
    email: 'farmer@example.com',
    name: 'Farmer A',
  });

  const payload = await verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.sub, '11111111-1111-4111-8111-111111111111');
  assert.equal(payload.role, 'farmer');

  const tampered = token.slice(0, -4) + 'xxxx';
  assert.equal(await verifySessionToken(tampered), null);
});

test('rate-limit: allows up to limit and blocks excess requests', () => {
  const key = `test-rl-${Date.now()}-${Math.random()}`;
  const r1 = checkRateLimit(key, 2, 60_000);
  const r2 = checkRateLimit(key, 2, 60_000);
  const r3 = checkRateLimit(key, 2, 60_000);

  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSeconds >= 1);
});

test('validators: registration & farm creation enforce explicit GPS consent and valid bounds', () => {
  const validReg = registerSchema.safeParse({
    full_name: 'Farmer A',
    email: 'farmera@example.com',
    phone: '+919876543210',
    password: 'StrongPassword123',
    village: 'Masinagudi',
    district: 'Nilgiris',
    state: 'Tamil Nadu',
    pincode: '643223',
    preferred_language: 'en',
    farm: {
      farm_name: 'North Paddy Field',
      latitude: 11.6643,
      longitude: 76.2711,
      location_consent: true,
    },
  });
  assert.equal(validReg.success, true);

  const missingConsent = registerSchema.safeParse({
    full_name: 'Farmer A',
    email: 'farmera@example.com',
    phone: '+919876543210',
    password: 'StrongPassword123',
    village: 'Masinagudi',
    district: 'Nilgiris',
    state: 'Tamil Nadu',
    pincode: '643223',
    farm: {
      farm_name: 'North Paddy Field',
      latitude: 11.6643,
      longitude: 76.2711,
      location_consent: false,
    },
  });
  assert.equal(missingConsent.success, false);

  const invalidCoords = createFarmSchema.safeParse({
    farm_name: 'Bad Farm',
    latitude: 95,
    longitude: 190,
    location_consent: true,
  });
  assert.equal(invalidCoords.success, false);

  const validLogin = loginSchema.safeParse({
    identifier: 'farmera@example.com',
    password: 'StrongPassword123',
  });
  assert.equal(validLogin.success, true);
});

test('validators: wildlife report and confirmation schemas enforce safe fields', () => {
  const validReport = createReportSchema.safeParse({
    animal_type: 'Elephant',
    animal_count: 2,
    latitude: 11.6643,
    longitude: 76.2711,
    location_name: 'River Bend',
    village: 'Masinagudi',
    image_url: '/uploads/sighting-123.jpg',
  });
  assert.equal(validReport.success, true);

  const badImageUrl = createReportSchema.safeParse({
    animal_type: 'Elephant',
    animal_count: 1,
    latitude: 11.6643,
    longitude: 76.2711,
    image_url: 'javascript:alert(1)',
  });
  assert.equal(badImageUrl.success, false);

  const badSpecies = createReportSchema.safeParse({
    animal_type: 'Dragon',
    animal_count: 1,
    latitude: 11.6643,
    longitude: 76.2711,
  });
  assert.equal(badSpecies.success, false);

  const confirmStill = createConfirmationSchema.safeParse({
    confirmation_type: 'still_present',
  });
  assert.equal(confirmStill.success, true);

  const confirmDupAlias = createConfirmationSchema.safeParse({
    confirmation_type: 'duplicate',
  });
  assert.equal(confirmDupAlias.success, true);
  if (confirmDupAlias.success) {
    assert.equal(confirmDupAlias.data.confirmation_type, 'incorrect_or_duplicate');
  }

  assert.equal(
    adminReportUpdateSchema.safeParse({ status: 'Community Confirmed' }).success,
    true
  );
  assert.equal(
    adminAnnouncementSchema.safeParse({
      title: 'Elephant Corridor Advisory',
      message: 'Keep clear of forest boundary tonight.',
      risk_level: 'HIGH',
    }).success,
    true
  );
});
