import type { PoolClient } from 'pg';
import { assessProximityRisk } from '@/lib/risk';
import type {
  AnimalType,
  ConfirmationType,
  Farm,
  ReportConfirmationItem,
  ReportStatus,
  RiskLevel,
  RiskThresholdsSetting,
  WildlifeReportPublic,
} from '@/types';

export const DEFAULT_ALERT_RADIUS_KM = 10;
export const EARTH_RADIUS_KM = 6371.0088;

export interface NearbyFarmerMatch {
  user_id: string;
  full_name: string;
  phone: string;
  preferred_language: string;
  push_enabled: boolean;
  push_subscription: unknown;
  farm_id: string;
  farm_name: string;
  distance_km: number;
}

export interface NearbySightingMatch {
  report_id: string;
  animal_type: AnimalType;
  animal_count: number;
  location_name: string | null;
  village: string | null;
  latitude: number;
  longitude: number;
  reported_at: string;
  expires_at: string;
  status: ReportStatus;
  farm_id: string;
  farm_name: string;
  distance_km: number;
}

export interface DuplicateSightingMatch {
  id: string;
  reporter_id: string;
  animal_type: AnimalType;
  reported_at: string;
  distance_meters: number;
}

/**
 * Pure geodesic Haversine distance (km) for unit checks and non-SQL helpers.
 * All authoritative 10 km alert calculations use PostgreSQL PostGIS ST_DWithin/ST_Distance.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

/**
 * Uses PostgreSQL PostGIS ST_DWithin & ST_Distance on GEOGRAPHY(Point, 4326)
 * to identify every active farmer with at least one consented farm within
 * radiusKm (default 10 km = 10000 meters), choosing each farmer's closest farm.
 */
export async function findNearbyFarmsForSighting(
  client: PoolClient,
  latitude: number,
  longitude: number,
  radiusKm: number = DEFAULT_ALERT_RADIUS_KM,
  excludeUserId?: string
): Promise<NearbyFarmerMatch[]> {
  const radiusMeters = Math.max(0.1, radiusKm) * 1000;
  const params: unknown[] = [longitude, latitude, radiusMeters];
  const excludeClause = excludeUserId ? 'AND f.user_id <> $4' : '';
  if (excludeUserId) {
    params.push(excludeUserId);
  }

  const sql = `
    SELECT DISTINCT ON (f.user_id)
      f.user_id,
      u.full_name,
      u.phone,
      u.preferred_language,
      u.push_enabled,
      u.push_subscription,
      f.id AS farm_id,
      f.farm_name,
      ROUND((ST_Distance(
        f.location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
      ) / 1000.0)::numeric, 2)::double precision AS distance_km
    FROM farms f
    INNER JOIN users u ON u.id = f.user_id
    WHERE u.is_active = TRUE
      AND u.role = 'farmer'
      AND f.location_consent = TRUE
      ${excludeClause}
      AND ST_DWithin(
        f.location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        $3
      )
    ORDER BY
      f.user_id,
      ST_Distance(
        f.location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
      ) ASC
  `;

  const res = await client.query(sql, params);
  return res.rows.map((row) => ({
    user_id: String(row.user_id),
    full_name: String(row.full_name),
    phone: String(row.phone),
    preferred_language: String(row.preferred_language ?? 'en'),
    push_enabled: Boolean(row.push_enabled),
    push_subscription: row.push_subscription ?? null,
    farm_id: String(row.farm_id),
    farm_name: String(row.farm_name),
    distance_km: Number(row.distance_km),
  }));
}

/**
 * Finds all active wildlife sightings within radiusKm of any of the user's
 * consented farms, selecting the user's closest farm to each sighting.
 */
export async function findNearbySightingsForUser(
  client: PoolClient,
  userId: string,
  radiusKm: number = DEFAULT_ALERT_RADIUS_KM
): Promise<NearbySightingMatch[]> {
  const radiusMeters = Math.max(0.1, radiusKm) * 1000;

  const sql = `
    SELECT DISTINCT ON (wr.id)
      wr.id AS report_id,
      wr.animal_type,
      wr.animal_count,
      wr.location_name,
      wr.village,
      wr.latitude,
      wr.longitude,
      wr.reported_at,
      wr.expires_at,
      wr.status,
      f.id AS farm_id,
      f.farm_name,
      ROUND((ST_Distance(f.location, wr.location) / 1000.0)::numeric, 2)::double precision AS distance_km
    FROM wildlife_reports wr
    INNER JOIN farms f ON f.user_id = $1 AND f.location_consent = TRUE
    WHERE wr.status IN ('Unverified', 'Community Confirmed')
      AND wr.expires_at > NOW()
      AND ST_DWithin(f.location, wr.location, $2)
    ORDER BY
      wr.id,
      ST_Distance(f.location, wr.location) ASC
  `;

  const res = await client.query(sql, [userId, radiusMeters]);
  const rows = res.rows.map((row) => ({
    report_id: String(row.report_id),
    animal_type: row.animal_type as AnimalType,
    animal_count: Number(row.animal_count),
    location_name: row.location_name ? String(row.location_name) : null,
    village: row.village ? String(row.village) : null,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    reported_at:
      row.reported_at instanceof Date
        ? row.reported_at.toISOString()
        : String(row.reported_at),
    expires_at:
      row.expires_at instanceof Date
        ? row.expires_at.toISOString()
        : String(row.expires_at),
    status: row.status as ReportStatus,
    farm_id: String(row.farm_id),
    farm_name: String(row.farm_name),
    distance_km: Number(row.distance_km),
  }));

  rows.sort((a, b) => a.distance_km - b.distance_km);
  return rows;
}

/**
 * Checks for recent nearby active reports of the same species (within 500 m and 30 min)
 * to catch accidental double-submissions or flag potential duplicates.
 */
export async function detectDuplicateSighting(
  client: PoolClient,
  params: {
    animalType: AnimalType;
    latitude: number;
    longitude: number;
    windowMinutes?: number;
    radiusMeters?: number;
  }
): Promise<DuplicateSightingMatch | null> {
  const windowMinutes = params.windowMinutes ?? 30;
  const radiusMeters = params.radiusMeters ?? 500;

  const res = await client.query(
    `
    SELECT
      id,
      reporter_id,
      animal_type,
      reported_at,
      ROUND(ST_Distance(
        location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography
      )::numeric, 1)::double precision AS distance_meters
    FROM wildlife_reports
    WHERE animal_type = $3
      AND status IN ('Unverified', 'Community Confirmed')
      AND expires_at > NOW()
      AND created_at >= NOW() - ($4::int * INTERVAL '1 minute')
      AND ST_DWithin(
        location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        $5
      )
    ORDER BY created_at DESC
    LIMIT 1
    `,
    [params.longitude, params.latitude, params.animalType, windowMinutes, radiusMeters]
  );

  const row = res.rows[0];
  if (!row) return null;

  return {
    id: String(row.id),
    reporter_id: String(row.reporter_id),
    animal_type: row.animal_type as AnimalType,
    reported_at:
      row.reported_at instanceof Date
        ? row.reported_at.toISOString()
        : String(row.reported_at),
    distance_meters: Number(row.distance_meters),
  };
}

/**
 * Counts prior reports of the same species within 5 km over the configured window
 * for recurring-sighting risk assessment.
 */
export async function countRecurringSightings(
  client: PoolClient,
  params: {
    animalType: AnimalType;
    latitude: number;
    longitude: number;
    windowHours: number;
    excludeReportId?: string;
  }
): Promise<number> {
  const queryParams: unknown[] = [
    params.longitude,
    params.latitude,
    params.animalType,
    params.windowHours,
  ];
  const excludeClause = params.excludeReportId ? 'AND id <> $5' : '';
  if (params.excludeReportId) {
    queryParams.push(params.excludeReportId);
  }

  const res = await client.query(
    `
    SELECT COUNT(*)::int AS count
    FROM wildlife_reports
    WHERE animal_type = $3
      AND status <> 'False Report'
      AND reported_at >= NOW() - ($4::int * INTERVAL '1 hour')
      ${excludeClause}
      AND ST_DWithin(
        location,
        ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography,
        5000
      )
    `,
    queryParams
  );

  return Number(res.rows[0]?.count ?? 0);
}

/**
 * Lazily transitions reports whose expires_at has passed to 'Expired' when
 * auto_expire_enabled is active.
 */
export async function expireStaleReports(client: PoolClient): Promise<number> {
  const settingRes = await client.query(
    `SELECT setting_value FROM admin_settings WHERE setting_name = 'report_expiration' LIMIT 1`
  );
  const autoExpire = settingRes.rows[0]?.setting_value?.auto_expire_enabled ?? true;
  if (!autoExpire) return 0;

  const updateRes = await client.query(
    `
    UPDATE wildlife_reports
    SET status = 'Expired'
    WHERE status IN ('Unverified', 'Community Confirmed')
      AND expires_at <= NOW()
    `
  );
  return updateRes.rowCount ?? 0;
}

export function mapFarmRow(row: Record<string, unknown>): Farm {
  return {
    id: String(row.id),
    user_id: String(row.user_id),
    farm_name: String(row.farm_name),
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    location_consent: Boolean(row.location_consent),
    is_primary: Boolean(row.is_primary),
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export interface PrivacySafeReportsFilter {
  viewerUserId: string;
  thresholds: RiskThresholdsSetting;
  animal_type?: AnimalType;
  village?: string;
  date_from?: string;
  date_to?: string;
  risk_level?: RiskLevel;
  status?: ReportStatus;
  mine?: boolean;
  reportId?: string;
  limit?: number;
  offset?: number;
}

/**
 * Queries wildlife_reports with strict privacy enforcement:
 * NEVER exposes reporter email, reporter phone, or other farmers' farm coordinates.
 * Computes distance_km solely against the authenticated viewer's own consented farms.
 */
export async function fetchPrivacySafeReports(
  client: PoolClient,
  filter: PrivacySafeReportsFilter
): Promise<{ reports: WildlifeReportPublic[]; total: number }> {
  const params: unknown[] = [filter.viewerUserId];
  const conditions: string[] = [];

  if (filter.reportId) {
    params.push(filter.reportId);
    conditions.push(`wr.id = $${params.length}`);
  }
  if (filter.animal_type) {
    params.push(filter.animal_type);
    conditions.push(`wr.animal_type = $${params.length}`);
  }
  if (filter.village) {
    params.push(`%${filter.village}%`);
    conditions.push(
      `(COALESCE(wr.village, '') ILIKE $${params.length} OR COALESCE(wr.location_name, '') ILIKE $${params.length})`
    );
  }
  if (filter.date_from) {
    params.push(filter.date_from);
    conditions.push(`wr.reported_at >= $${params.length}::timestamptz`);
  }
  if (filter.date_to) {
    const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(filter.date_to);
    params.push(filter.date_to);
    if (isDateOnly) {
      conditions.push(`wr.reported_at < ($${params.length}::date + INTERVAL '1 day')`);
    } else {
      conditions.push(`wr.reported_at <= $${params.length}::timestamptz`);
    }
  }
  if (filter.status) {
    params.push(filter.status);
    conditions.push(`wr.status = $${params.length}`);
  }
  if (filter.mine) {
    conditions.push(`wr.reporter_id = $1`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const windowHours = filter.thresholds.recurring_window_hours || 24;
  params.push(windowHours);
  const windowIdx = params.length;

  const sql = `
    SELECT
      wr.id,
      wr.reporter_id,
      u.full_name AS reporter_name,
      wr.animal_type,
      wr.animal_count,
      wr.latitude,
      wr.longitude,
      wr.location_name,
      wr.village,
      wr.movement_direction,
      wr.description,
      wr.image_url,
      wr.reported_at,
      wr.status,
      wr.created_at,
      wr.expires_at,
      (
        SELECT ROUND((ST_Distance(f.location, wr.location) / 1000.0)::numeric, 2)::double precision
        FROM farms f
        WHERE f.user_id = $1 AND f.location_consent = TRUE
        ORDER BY ST_Distance(f.location, wr.location) ASC
        LIMIT 1
      ) AS distance_km,
      (
        SELECT COUNT(*)::int
        FROM wildlife_reports wr2
        WHERE wr2.id <> wr.id
          AND wr2.animal_type = wr.animal_type
          AND wr2.status <> 'False Report'
          AND wr2.reported_at >= wr.reported_at - ($${windowIdx}::int * INTERVAL '1 hour')
          AND wr2.reported_at <= wr.reported_at
          AND ST_DWithin(wr2.location, wr.location, 5000)
      ) AS recurring_count,
      COALESCE(SUM(CASE WHEN rc.confirmation_type = 'still_present' THEN 1 ELSE 0 END), 0)::int AS still_present_count,
      COALESCE(SUM(CASE WHEN rc.confirmation_type = 'no_longer_seen' THEN 1 ELSE 0 END), 0)::int AS no_longer_seen_count,
      COALESCE(SUM(CASE WHEN rc.confirmation_type = 'incorrect_or_duplicate' THEN 1 ELSE 0 END), 0)::int AS incorrect_or_duplicate_count,
      MAX(CASE WHEN rc.user_id = $1 THEN rc.confirmation_type ELSE NULL END) AS user_confirmation
    FROM wildlife_reports wr
    INNER JOIN users u ON u.id = wr.reporter_id
    LEFT JOIN report_confirmations rc ON rc.report_id = wr.id
    ${whereClause}
    GROUP BY wr.id, u.full_name
    ORDER BY wr.reported_at DESC
  `;

  const res = await client.query(sql, params);

  let mapped: WildlifeReportPublic[] = res.rows.map((row) => {
    const distanceKm =
      row.distance_km !== null && row.distance_km !== undefined
        ? Number(row.distance_km)
        : null;
    const recurringCount = Number(row.recurring_count ?? 0);
    const animalType = row.animal_type as AnimalType;
    const status = row.status as ReportStatus;
    const reportedAt =
      row.reported_at instanceof Date
        ? row.reported_at.toISOString()
        : String(row.reported_at);

    let riskLevel: RiskLevel | null = null;
    if (distanceKm !== null && distanceKm <= (filter.thresholds.alert_radius_km || 10)) {
      riskLevel = assessProximityRisk({
        distanceKm,
        animalType,
        animalCount: Number(row.animal_count),
        recurringCount,
        reportedAt,
        status,
        thresholds: filter.thresholds,
      }).risk_level;
    }

    return {
      id: String(row.id),
      reporter_id: String(row.reporter_id),
      reporter_name: String(row.reporter_name),
      animal_type: animalType,
      animal_count: Number(row.animal_count),
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      location_name: row.location_name ? String(row.location_name) : null,
      village: row.village ? String(row.village) : null,
      movement_direction: row.movement_direction ? String(row.movement_direction) : null,
      description: row.description ? String(row.description) : null,
      image_url: row.image_url ? String(row.image_url) : null,
      reported_at: reportedAt,
      status,
      created_at:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : String(row.created_at),
      expires_at:
        row.expires_at instanceof Date
          ? row.expires_at.toISOString()
          : String(row.expires_at),
      distance_km: distanceKm,
      risk_level: riskLevel,
      confirmations: {
        still_present: Number(row.still_present_count ?? 0),
        no_longer_seen: Number(row.no_longer_seen_count ?? 0),
        incorrect_or_duplicate: Number(row.incorrect_or_duplicate_count ?? 0),
        user_confirmation: row.user_confirmation
          ? (String(row.user_confirmation) as ConfirmationType)
          : null,
      },
    };
  });

  if (filter.risk_level) {
    mapped = mapped.filter((r) => r.risk_level === filter.risk_level);
  }

  const total = mapped.length;
  const offset = filter.offset ?? 0;
  const limit = filter.limit ?? 50;
  const paged = mapped.slice(offset, offset + limit);

  return { reports: paged, total };
}

export async function fetchReportConfirmationsHistory(
  client: PoolClient,
  reportId: string
): Promise<ReportConfirmationItem[]> {
  const res = await client.query(
    `
    SELECT
      rc.id,
      rc.report_id,
      rc.user_id,
      u.full_name AS user_name,
      rc.confirmation_type,
      rc.notes,
      rc.created_at
    FROM report_confirmations rc
    INNER JOIN users u ON u.id = rc.user_id
    WHERE rc.report_id = $1
    ORDER BY rc.created_at DESC
    `,
    [reportId]
  );

  return res.rows.map((row) => ({
    id: String(row.id),
    report_id: String(row.report_id),
    user_id: String(row.user_id),
    user_name: String(row.user_name),
    confirmation_type: row.confirmation_type as ConfirmationType,
    notes: row.notes ? String(row.notes) : null,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  }));
}
