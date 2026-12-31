/**
 * In-memory PostgreSQL + PostGIS test double for WildGuard unit & acceptance tests
 * when a live PostgreSQL/PostGIS server is unavailable in the sandbox.
 *
 * Captures every SQL statement executed so tests can assert:
 *  - PostGIS ST_DWithin(..., 10000) and ST_Distance(...) usage
 *  - ON CONFLICT (user_id, report_id, notification_type) DO NOTHING deduplication
 *  - Parameterized queries (no string-interpolated user input)
 *  - Accurate geodesic distance filtering & sorting using Haversine over WGS84
 */

import crypto from 'node:crypto';
import { haversineDistanceKm } from './geo-fixture.mjs';

export function createMockDatabase() {
  const state = {
    users: [],
    farms: [],
    wildlife_reports: [],
    notifications: [],
    report_confirmations: [],
    safety_precautions: [
      {
        id: crypto.randomUUID(),
        animal_type: 'Elephant',
        precaution_title: 'Keep a safe distance',
        precaution_description:
          'Do not approach or attempt to photograph the elephant at close range.',
        display_order: 1,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      {
        id: crypto.randomUUID(),
        animal_type: 'Elephant',
        precaution_title: 'Move to a protected shelter',
        precaution_description: 'Stay indoors or move to a safe, protected location.',
        display_order: 2,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      {
        id: crypto.randomUUID(),
        animal_type: 'General',
        precaution_title: 'Never approach wild animals',
        precaution_description: 'Never approach wild animals.',
        display_order: 1,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
    ],
    admin_settings: [
      {
        setting_name: 'risk_thresholds',
        setting_value: {
          high_max_km: 2,
          medium_max_km: 5,
          low_max_km: 10,
          alert_radius_km: 10,
          high_risk_species: ['Elephant', 'Leopard'],
          recurring_window_hours: 24,
          recurring_min_count: 2,
          high_count_escalation_threshold: 3,
        },
      },
      {
        setting_name: 'report_expiration',
        setting_value: {
          default_expiration_hours: 24,
          auto_expire_enabled: true,
        },
      },
      {
        setting_name: 'notification_settings',
        setting_value: {
          in_app_enabled: true,
          push_enabled: true,
          sms_enabled: false,
          prevent_duplicate_alerts: true,
        },
      },
      {
        setting_name: 'emergency_contacts',
        setting_value: {
          is_configured: false,
          notice:
            'No emergency phone numbers are configured yet. An administrator must add verified local Forest Department and emergency helpline contacts in Admin Safety Settings.',
          contacts: [],
        },
      },
    ],
  };

  const executedQueries = [];

  function findNearbyFarms(lon, lat, radiusMeters, excludeUserId = null) {
    const radiusKm = radiusMeters / 1000;
    const matches = [];
    for (const farm of state.farms) {
      const owner = state.users.find((u) => u.id === farm.user_id);
      if (!owner || !owner.is_active) continue;
      if (excludeUserId && owner.id === excludeUserId) continue;
      const distanceKm = haversineDistanceKm(lat, lon, farm.latitude, farm.longitude);
      if (distanceKm <= radiusKm) {
        matches.push({
          user_id: owner.id,
          farm_id: farm.id,
          farm_name: farm.farm_name,
          distance_km: Number(distanceKm.toFixed(2)),
          push_enabled: owner.push_enabled,
          push_subscription: owner.push_subscription,
          phone: owner.phone,
          preferred_language: owner.preferred_language,
        });
      }
    }
    // Sort by closest farm per user so deduplication keeps closest farm
    matches.sort((a, b) => a.distance_km - b.distance_km);
    const seen = new Set();
    return matches.filter((m) => {
      if (seen.has(m.user_id)) return false;
      seen.add(m.user_id);
      return true;
    });
  }

  function recordQuery(text, params = []) {
    executedQueries.push({ text: text.replace(/\s+/g, ' ').trim(), params });
  }

  return {
    state,
    executedQueries,
    findNearbyFarms,
    recordQuery,
    resetQueries() {
      executedQueries.length = 0;
    },
  };
}
