import { Router } from 'express';
import { withUserContext } from '@/lib/db';
import {
  countRecurringSightings,
  expireStaleReports,
  fetchPrivacySafeReports,
  findNearbySightingsForUser,
  mapFarmRow,
} from '@/lib/geo';
import {
  assessProximityRisk,
  fetchSafetyPrecautionsBundle,
  getAdminSettings,
} from '@/lib/risk';
import { sendValidationError } from '@/lib/validators/common';
import { reportsQuerySchema } from '@/lib/validators/reports';
import { asyncHandler, requireAuth } from '@/middleware/auth';
import {
  ANIMAL_TYPES,
  type AnimalType,
  type NearbyAlertItem,
  type PrecautionCategory,
  type ReportStatus,
  type RiskLevel,
} from '@/types';

const VALID_CATEGORIES = new Set<string>([...ANIMAL_TYPES, 'General']);

export const alertsRouter = Router();

alertsRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const result = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
      await expireStaleReports(client);
      const settings = await getAdminSettings(client);
      const radiusKm = settings.risk_thresholds.alert_radius_km || 10;

      const farmsRes = await client.query(
        `SELECT COUNT(*)::int AS count FROM farms WHERE user_id = $1 AND location_consent = TRUE`,
        [user.id]
      );
      const hasRegisteredFarm = Number(farmsRes.rows[0]?.count ?? 0) > 0;

      if (!hasRegisteredFarm) {
        return {
          alerts: [] as NearbyAlertItem[],
          radius_km: radiusKm,
          has_registered_farm: false,
        };
      }

      const sightings = await findNearbySightingsForUser(client, user.id, radiusKm);
      const notifRes = await client.query(
        `
        SELECT id, report_id
        FROM notifications
        WHERE user_id = $1 AND notification_type = 'wildlife_alert' AND report_id IS NOT NULL
        `,
        [user.id]
      );
      const notifByReport = new Map<string, string>();
      for (const row of notifRes.rows) {
        notifByReport.set(String(row.report_id), String(row.id));
      }

      const safetyBundle = await fetchSafetyPrecautionsBundle(client);
      const alerts: NearbyAlertItem[] = [];

      for (const s of sightings) {
        const recurringCount = await countRecurringSightings(client, {
          animalType: s.animal_type,
          latitude: s.latitude,
          longitude: s.longitude,
          windowHours: settings.risk_thresholds.recurring_window_hours,
          excludeReportId: s.report_id,
        });

        const risk = assessProximityRisk({
          distanceKm: s.distance_km,
          animalType: s.animal_type,
          animalCount: s.animal_count,
          recurringCount,
          reportedAt: s.reported_at,
          status: s.status,
          thresholds: settings.risk_thresholds,
        });

        const speciesPrecautions = safetyBundle.precautions.filter(
          (p) => p.animal_type === s.animal_type
        );

        alerts.push({
          notification_id: notifByReport.get(s.report_id) ?? null,
          report_id: s.report_id,
          animal_type: s.animal_type,
          animal_count: s.animal_count,
          location_name: s.location_name,
          village: s.village,
          latitude: s.latitude,
          longitude: s.longitude,
          reported_at: s.reported_at,
          expires_at: s.expires_at,
          status: s.status,
          farm_id: s.farm_id,
          farm_name: s.farm_name,
          distance_km: s.distance_km,
          risk_level: risk.risk_level,
          risk_explanation: risk.risk_explanation,
          safety_precautions: [
            ...speciesPrecautions,
            ...safetyBundle.general_precautions,
          ],
        });
      }

      return {
        alerts,
        radius_km: radiusKm,
        has_registered_farm: true,
      };
    });

    res.status(200).json(result);
  })
);

export const dashboardRouter = Router();

const dashboardSummaryHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const summary = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
    await expireStaleReports(client);
    const settings = await getAdminSettings(client);
    const radiusKm = settings.risk_thresholds.alert_radius_km || 10;

    const [countsRes, farmsRes, recentRes, safetyBundle] = await Promise.all([
      client.query(
        `
        SELECT
          (SELECT COUNT(*)::int FROM wildlife_reports) AS total_reports,
          (SELECT COUNT(*)::int FROM wildlife_reports WHERE reporter_id = $1) AS my_reports,
          (SELECT COUNT(*)::int FROM users WHERE role = 'farmer' AND is_active = TRUE) AS community_farmers
        `,
        [user.id]
      ),
      client.query(
        `
        SELECT id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
        FROM farms
        WHERE user_id = $1
        ORDER BY is_primary DESC, created_at ASC
        `,
        [user.id]
      ),
      fetchPrivacySafeReports(client, {
        viewerUserId: user.id,
        thresholds: settings.risk_thresholds,
        limit: 8,
        offset: 0,
      }),
      fetchSafetyPrecautionsBundle(client),
    ]);

    const userFarms = farmsRes.rows.map(mapFarmRow);
    const primaryFarm = userFarms.find((f) => f.is_primary) ?? userFarms[0] ?? null;
    const hasRegisteredFarm = userFarms.some((f) => f.location_consent);

    const nearbyAlerts: NearbyAlertItem[] = [];
    if (hasRegisteredFarm) {
      const sightings = await findNearbySightingsForUser(client, user.id, radiusKm);
      const notifRes = await client.query(
        `
        SELECT id, report_id
        FROM notifications
        WHERE user_id = $1 AND notification_type = 'wildlife_alert' AND report_id IS NOT NULL
        `,
        [user.id]
      );
      const notifMap = new Map<string, string>();
      for (const r of notifRes.rows) {
        notifMap.set(String(r.report_id), String(r.id));
      }

      for (const s of sightings) {
        const recurringCount = await countRecurringSightings(client, {
          animalType: s.animal_type,
          latitude: s.latitude,
          longitude: s.longitude,
          windowHours: settings.risk_thresholds.recurring_window_hours,
          excludeReportId: s.report_id,
        });
        const risk = assessProximityRisk({
          distanceKm: s.distance_km,
          animalType: s.animal_type,
          animalCount: s.animal_count,
          recurringCount,
          reportedAt: s.reported_at,
          status: s.status,
          thresholds: settings.risk_thresholds,
        });
        const speciesPrecautions = safetyBundle.precautions.filter(
          (p) => p.animal_type === s.animal_type
        );

        nearbyAlerts.push({
          notification_id: notifMap.get(s.report_id) ?? null,
          report_id: s.report_id,
          animal_type: s.animal_type,
          animal_count: s.animal_count,
          location_name: s.location_name,
          village: s.village,
          latitude: s.latitude,
          longitude: s.longitude,
          reported_at: s.reported_at,
          expires_at: s.expires_at,
          status: s.status,
          farm_id: s.farm_id,
          farm_name: s.farm_name,
          distance_km: s.distance_km,
          risk_level: risk.risk_level,
          risk_explanation: risk.risk_explanation,
          safety_precautions: [
            ...speciesPrecautions,
            ...safetyBundle.general_precautions,
          ],
        });
      }
    }

    const highRiskReports = nearbyAlerts.filter((a) => a.risk_level === 'HIGH').length;
    const c = countsRes.rows[0];

    return {
      stats: {
        total_reports: Number(c.total_reports ?? 0),
        active_nearby_alerts: nearbyAlerts.length,
        high_risk_reports: highRiskReports,
        my_reports: Number(c.my_reports ?? 0),
        community_farmers: Number(c.community_farmers ?? 0),
      },
      recent_activity: recentRes.reports,
      nearby_alerts: nearbyAlerts,
      has_registered_farm: hasRegisteredFarm,
      primary_farm: primaryFarm,
    };
  });

  res.status(200).json(summary);
});

dashboardRouter.get('/', requireAuth, dashboardSummaryHandler);
dashboardRouter.get('/summary', requireAuth, dashboardSummaryHandler);

export const mapRouter = Router();

mapRouter.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const parsed = reportsQuerySchema.safeParse({
      animal_type: typeof req.query.animal_type === 'string' && req.query.animal_type ? req.query.animal_type : undefined,
      village: typeof req.query.village === 'string' && req.query.village ? req.query.village : undefined,
      date_from: typeof req.query.date_from === 'string' && req.query.date_from ? req.query.date_from : undefined,
      date_to: typeof req.query.date_to === 'string' && req.query.date_to ? req.query.date_to : undefined,
      risk_level: typeof req.query.risk_level === 'string' && req.query.risk_level ? req.query.risk_level : undefined,
      status: typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined,
      limit: typeof req.query.limit === 'string' && req.query.limit ? req.query.limit : '150',
      offset: typeof req.query.offset === 'string' && req.query.offset ? req.query.offset : '0',
    });

    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid map filter parameters');
      return;
    }

    const q = parsed.data;
    const payload = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
      await expireStaleReports(client);
      const settings = await getAdminSettings(client);

      const [reportsResult, farmsRes] = await Promise.all([
        fetchPrivacySafeReports(client, {
          viewerUserId: user.id,
          thresholds: settings.risk_thresholds,
          animal_type: q.animal_type as AnimalType | undefined,
          village: q.village,
          date_from: q.date_from,
          date_to: q.date_to,
          risk_level: q.risk_level as RiskLevel | undefined,
          status: q.status as ReportStatus | undefined,
          limit: q.limit,
          offset: q.offset,
        }),
        client.query(
          `
          SELECT id, user_id, farm_name, latitude, longitude, location_consent, is_primary, created_at
          FROM farms
          WHERE user_id = $1
          ORDER BY is_primary DESC, created_at ASC
          `,
          [user.id]
        ),
      ]);

      return {
        reports: reportsResult.reports,
        total: reportsResult.total,
        user_farms: farmsRes.rows.map(mapFarmRow),
        radius_km: settings.risk_thresholds.alert_radius_km || 10,
      };
    });

    res.status(200).json(payload);
  })
);

export const safetyRouter = Router();

safetyRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const animalTypeParam =
      typeof req.query.animal_type === 'string' ? req.query.animal_type.trim() : '';

    if (animalTypeParam && !VALID_CATEGORIES.has(animalTypeParam)) {
      res.status(400).json({
        error: 'Invalid animal_type parameter',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const bundle = await withUserContext(null, async (client) =>
      fetchSafetyPrecautionsBundle(
        client,
        (animalTypeParam || undefined) as PrecautionCategory | undefined
      )
    );

    res.status(200).json(bundle);
  })
);
