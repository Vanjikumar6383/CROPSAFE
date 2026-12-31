import { Router } from 'express';
import { mapUserRowToPublic } from '@/lib/auth';
import { withUserContext } from '@/lib/db';
import { expireStaleReports, fetchPrivacySafeReports } from '@/lib/geo';
import {
  mapNotificationRow,
  notifyWatchersOnReportStatusChange,
} from '@/lib/notifications';
import { sendWebPushNotification } from '@/lib/push';
import { emitToUser } from '@/lib/realtime';
import { getAdminSettings, mapSafetyPrecautionRow } from '@/lib/risk';
import {
  adminAnnouncementSchema,
  adminFarmerUpdateSchema,
  adminReportUpdateSchema,
  createPrecautionSchema,
  updateAdminSettingsSchema,
  updatePrecautionSchema,
} from '@/lib/validators/admin';
import { parseUuidParam, sendValidationError } from '@/lib/validators/common';
import { reportsQuerySchema } from '@/lib/validators/reports';
import { asyncHandler, requireAdmin } from '@/middleware/auth';
import type {
  AnimalType,
  NotificationItem,
  ReportStatus,
  RiskLevel,
} from '@/types';

const router = Router();

router.use(requireAdmin);

router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const overview = await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
      await expireStaleReports(client);

      const [statsRes, speciesRes, highRiskRes, villageRes] = await Promise.all([
        client.query(`
          SELECT
            (SELECT COUNT(*)::int FROM users WHERE role = 'farmer') AS total_farmers,
            (SELECT COUNT(*)::int FROM users WHERE role = 'farmer' AND is_active = TRUE) AS active_farmers,
            (SELECT COUNT(*)::int FROM wildlife_reports) AS total_reports,
            (SELECT COUNT(*)::int FROM wildlife_reports WHERE status IN ('Unverified', 'Community Confirmed')) AS active_reports,
            (SELECT COUNT(*)::int FROM wildlife_reports WHERE status = 'Community Confirmed') AS confirmed_reports,
            (SELECT COUNT(*)::int FROM wildlife_reports WHERE status = 'False Report') AS false_reports
        `),
        client.query(`
          SELECT animal_type, COUNT(*)::int AS count
          FROM wildlife_reports
          GROUP BY animal_type
          ORDER BY count DESC, animal_type ASC
        `),
        client.query(`
          SELECT
            COALESCE(NULLIF(TRIM(village), ''), 'Unspecified') AS village,
            COUNT(*)::int AS active_count,
            MAX(reported_at) AS latest_reported_at
          FROM wildlife_reports
          WHERE status IN ('Unverified', 'Community Confirmed')
          GROUP BY COALESCE(NULLIF(TRIM(village), ''), 'Unspecified')
          ORDER BY active_count DESC, latest_reported_at DESC
          LIMIT 10
        `),
        client.query(`
          SELECT
            v.village,
            COALESCE(MAX(u.district), 'Unknown') AS district,
            COUNT(DISTINCT wr.id)::int AS total_reports,
            COUNT(DISTINCT CASE WHEN wr.status IN ('Unverified', 'Community Confirmed') THEN wr.id END)::int AS active_reports,
            COUNT(DISTINCT u.id)::int AS farmer_count
          FROM (
            SELECT DISTINCT COALESCE(NULLIF(TRIM(village), ''), 'Unspecified') AS village
            FROM wildlife_reports
            UNION
            SELECT DISTINCT COALESCE(NULLIF(TRIM(village), ''), 'Unspecified') AS village
            FROM users
            WHERE role = 'farmer'
          ) v
          LEFT JOIN wildlife_reports wr
            ON COALESCE(NULLIF(TRIM(wr.village), ''), 'Unspecified') = v.village
          LEFT JOIN users u
            ON u.role = 'farmer'
            AND COALESCE(NULLIF(TRIM(u.village), ''), 'Unspecified') = v.village
          GROUP BY v.village
          ORDER BY total_reports DESC, farmer_count DESC, v.village ASC
          LIMIT 50
        `),
      ]);

      const s = statsRes.rows[0];
      return {
        stats: {
          total_farmers: Number(s.total_farmers ?? 0),
          active_farmers: Number(s.active_farmers ?? 0),
          total_reports: Number(s.total_reports ?? 0),
          active_reports: Number(s.active_reports ?? 0),
          confirmed_reports: Number(s.confirmed_reports ?? 0),
          false_reports: Number(s.false_reports ?? 0),
        },
        reports_by_species: speciesRes.rows.map((r) => ({
          animal_type: r.animal_type as AnimalType,
          count: Number(r.count),
        })),
        high_risk_locations: highRiskRes.rows.map((r) => ({
          village: String(r.village),
          active_count: Number(r.active_count),
          latest_reported_at:
            r.latest_reported_at instanceof Date
              ? r.latest_reported_at.toISOString()
              : String(r.latest_reported_at),
        })),
        village_stats: villageRes.rows.map((r) => ({
          village: String(r.village),
          district: String(r.district),
          total_reports: Number(r.total_reports),
          active_reports: Number(r.active_reports),
          farmer_count: Number(r.farmer_count),
        })),
      };
    });

    res.status(200).json(overview);
  })
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const parsed = reportsQuerySchema.safeParse({
      animal_type: typeof req.query.animal_type === 'string' && req.query.animal_type ? req.query.animal_type : undefined,
      village: typeof req.query.village === 'string' && req.query.village ? req.query.village : undefined,
      date_from: typeof req.query.date_from === 'string' && req.query.date_from ? req.query.date_from : undefined,
      date_to: typeof req.query.date_to === 'string' && req.query.date_to ? req.query.date_to : undefined,
      risk_level: typeof req.query.risk_level === 'string' && req.query.risk_level ? req.query.risk_level : undefined,
      status: typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined,
      limit: typeof req.query.limit === 'string' && req.query.limit ? req.query.limit : '100',
      offset: typeof req.query.offset === 'string' && req.query.offset ? req.query.offset : '0',
    });

    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid admin report filter');
      return;
    }

    const q = parsed.data;
    const data = await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
      await expireStaleReports(client);
      const settings = await getAdminSettings(client);
      return fetchPrivacySafeReports(client, {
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
      });
    });

    res.status(200).json(data);
  })
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const reportId = parseUuidParam(req.params.id);
    if (!reportId) {
      res.status(400).json({ error: 'Invalid report ID', code: 'INVALID_ID' });
      return;
    }

    const parsed = adminReportUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid report status update');
      return;
    }

    const outcome = await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
      const existingRes = await client.query(
        `SELECT status FROM wildlife_reports WHERE id = $1 LIMIT 1`,
        [reportId]
      );
      if (existingRes.rows.length === 0) return null;

      const previousStatus = String(existingRes.rows[0].status) as ReportStatus;
      await client.query(`UPDATE wildlife_reports SET status = $1 WHERE id = $2`, [
        parsed.data.status,
        reportId,
      ]);

      const settings = await getAdminSettings(client);
      const { reports } = await fetchPrivacySafeReports(client, {
        viewerUserId: user.id,
        thresholds: settings.risk_thresholds,
        reportId,
        limit: 1,
        offset: 0,
      });
      return { previousStatus, report: reports[0] };
    });

    if (!outcome) {
      res.status(404).json({ error: 'Wildlife report not found', code: 'NOT_FOUND' });
      return;
    }

    if (outcome.report.status !== outcome.previousStatus) {
      await notifyWatchersOnReportStatusChange({
        reportId,
        actorUserId: user.id,
        animalType: outcome.report.animal_type as AnimalType,
        locationLabel:
          outcome.report.location_name || outcome.report.village || 'reported area',
        newStatus: outcome.report.status,
      });
    }

    res.status(200).json({ report: outcome.report });
  })
);

router.get(
  '/farmers',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const village = typeof req.query.village === 'string' ? req.query.village.trim() : '';

    const farmers = await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
      const params: unknown[] = [];
      const conditions: string[] = [];

      if (search) {
        params.push(`%${search}%`);
        conditions.push(
          `(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR u.phone ILIKE $${params.length})`
        );
      }
      if (village) {
        params.push(`%${village}%`);
        conditions.push(`u.village ILIKE $${params.length}`);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

      const result = await client.query(
        `
        SELECT
          u.id, u.full_name, u.email, u.phone, u.village, u.district, u.state,
          u.pincode, u.preferred_language, u.role, u.is_verified, u.is_active,
          u.push_enabled, u.created_at,
          COUNT(DISTINCT f.id)::int AS farm_count,
          COUNT(DISTINCT wr.id)::int AS report_count
        FROM users u
        LEFT JOIN farms f ON f.user_id = u.id
        LEFT JOIN wildlife_reports wr ON wr.reporter_id = u.id
        ${whereClause}
        GROUP BY u.id
        ORDER BY u.created_at DESC
        `,
        params
      );

      return result.rows.map((row) => ({
        ...mapUserRowToPublic(row),
        farm_count: Number(row.farm_count ?? 0),
        report_count: Number(row.report_count ?? 0),
      }));
    });

    res.status(200).json({ farmers });
  })
);

router.patch(
  '/farmers/:id',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const farmerId = parseUuidParam(req.params.id);
    if (!farmerId) {
      res.status(400).json({ error: 'Invalid user ID', code: 'INVALID_ID' });
      return;
    }

    const parsed = adminFarmerUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid farmer update data');
      return;
    }

    const input = parsed.data;
    if (farmerId === user.id && input.is_active === false) {
      res.status(400).json({
        error: 'You cannot deactivate your own admin account.',
        code: 'FORBIDDEN_SELF_ACTION',
      });
      return;
    }

    const setClauses: string[] = [];
    const values: unknown[] = [];

    if (input.is_verified !== undefined) {
      values.push(input.is_verified);
      setClauses.push(`is_verified = $${values.length}`);
    }
    if (input.is_active !== undefined) {
      values.push(input.is_active);
      setClauses.push(`is_active = $${values.length}`);
    }
    if (input.role !== undefined) {
      values.push(input.role);
      setClauses.push(`role = $${values.length}`);
    }

    values.push(farmerId);
    const idIdx = values.length;

    const updated = await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
      const result = await client.query(
        `
        UPDATE users
        SET ${setClauses.join(', ')}
        WHERE id = $${idIdx}
        RETURNING id, full_name, email, phone, village, district, state, pincode,
                  preferred_language, role, is_verified, is_active, push_enabled, created_at
        `,
        values
      );
      if (!result.rows[0]) return null;

      const countsRes = await client.query(
        `
        SELECT
          (SELECT COUNT(*)::int FROM farms WHERE user_id = $1) AS farm_count,
          (SELECT COUNT(*)::int FROM wildlife_reports WHERE reporter_id = $1) AS report_count
        `,
        [farmerId]
      );
      return {
        ...mapUserRowToPublic(result.rows[0]),
        farm_count: Number(countsRes.rows[0]?.farm_count ?? 0),
        report_count: Number(countsRes.rows[0]?.report_count ?? 0),
      };
    });

    if (!updated) {
      res.status(404).json({ error: 'User not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json({ farmer: updated });
  })
);

const listPrecautionsHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const animalType =
    typeof req.query.animal_type === 'string' ? req.query.animal_type.trim() : '';

  const precautions = await withUserContext(
    { id: user.id, role: 'admin' },
    async (client) => {
      const result = animalType
        ? await client.query(
            `
            SELECT id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
            FROM safety_precautions
            WHERE animal_type = $1
            ORDER BY display_order ASC, precaution_title ASC
            `,
            [animalType]
          )
        : await client.query(
            `
            SELECT id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
            FROM safety_precautions
            ORDER BY animal_type ASC, display_order ASC, precaution_title ASC
            `
          );
      return result.rows.map(mapSafetyPrecautionRow);
    }
  );

  res.status(200).json({ precautions });
});

const createPrecautionHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const parsed = createPrecautionSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error, 'Invalid safety precaution data');
    return;
  }

  const input = parsed.data;
  try {
    const precaution = await withUserContext(
      { id: user.id, role: 'admin' },
      async (client) => {
        const result = await client.query(
          `
          INSERT INTO safety_precautions (
            animal_type,
            precaution_title,
            precaution_description,
            display_order,
            is_active
          )
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
          `,
          [
            input.animal_type,
            input.precaution_title,
            input.precaution_description,
            input.display_order,
            input.is_active,
          ]
        );
        return mapSafetyPrecautionRow(result.rows[0]);
      }
    );

    res.status(201).json({ precaution });
  } catch (error: unknown) {
    const pgError = error as { code?: string };
    if (pgError?.code === '23505') {
      res.status(409).json({
        error: 'A safety precaution with this title already exists for this animal type.',
        code: 'DUPLICATE_PRECAUTION',
      });
      return;
    }
    throw error;
  }
});

async function updatePrecautionById(
  adminUserId: string,
  rawId: unknown,
  body: unknown,
  res: Parameters<typeof sendValidationError>[0]
): Promise<void> {
  const precautionId = parseUuidParam(rawId);
  if (!precautionId) {
    res.status(400).json({ error: 'Invalid precaution ID', code: 'INVALID_ID' });
    return;
  }

  const parsed = updatePrecautionSchema.safeParse(body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error, 'Invalid safety precaution update');
    return;
  }

  const input = parsed.data;
  const setClauses: string[] = [];
  const values: unknown[] = [];

  if (input.animal_type !== undefined) {
    values.push(input.animal_type);
    setClauses.push(`animal_type = $${values.length}`);
  }
  if (input.precaution_title !== undefined) {
    values.push(input.precaution_title);
    setClauses.push(`precaution_title = $${values.length}`);
  }
  if (input.precaution_description !== undefined) {
    values.push(input.precaution_description);
    setClauses.push(`precaution_description = $${values.length}`);
  }
  if (input.display_order !== undefined) {
    values.push(input.display_order);
    setClauses.push(`display_order = $${values.length}`);
  }
  if (input.is_active !== undefined) {
    values.push(input.is_active);
    setClauses.push(`is_active = $${values.length}`);
  }

  values.push(precautionId);
  const idIdx = values.length;

  try {
    const precaution = await withUserContext(
      { id: adminUserId, role: 'admin' },
      async (client) => {
        const result = await client.query(
          `
          UPDATE safety_precautions
          SET ${setClauses.join(', ')}
          WHERE id = $${idIdx}
          RETURNING id, animal_type, precaution_title, precaution_description, display_order, is_active, updated_at
          `,
          values
        );
        return result.rows[0] ? mapSafetyPrecautionRow(result.rows[0]) : null;
      }
    );

    if (!precaution) {
      res.status(404).json({ error: 'Safety precaution not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json({ precaution });
  } catch (error: unknown) {
    const pgError = error as { code?: string };
    if (pgError?.code === '23505') {
      res.status(409).json({
        error: 'Duplicate safety precaution title for this animal type.',
        code: 'DUPLICATE_PRECAUTION',
      });
      return;
    }
    throw error;
  }
}

async function deletePrecautionById(
  adminUserId: string,
  rawId: unknown,
  res: Parameters<typeof sendValidationError>[0]
): Promise<void> {
  const precautionId = parseUuidParam(rawId);
  if (!precautionId) {
    res.status(400).json({ error: 'Invalid precaution ID', code: 'INVALID_ID' });
    return;
  }

  const deleted = await withUserContext(
    { id: adminUserId, role: 'admin' },
    async (client) => {
      const result = await client.query(
        `DELETE FROM safety_precautions WHERE id = $1 RETURNING id`,
        [precautionId]
      );
      return result.rows.length > 0;
    }
  );

  if (!deleted) {
    res.status(404).json({ error: 'Safety precaution not found', code: 'NOT_FOUND' });
    return;
  }

  res.status(200).json({ message: 'Safety precaution deleted.' });
}

router.get('/safety-precautions', listPrecautionsHandler);
router.post('/safety-precautions', createPrecautionHandler);
router.patch(
  '/safety-precautions/:id',
  asyncHandler(async (req, res) => {
    await updatePrecautionById(req.authUser!.id, req.params.id, req.body, res);
  })
);
router.delete(
  '/safety-precautions/:id',
  asyncHandler(async (req, res) => {
    await deletePrecautionById(req.authUser!.id, req.params.id, res);
  })
);

router.get('/safety', listPrecautionsHandler);
router.post('/safety', createPrecautionHandler);
router.patch(
  '/safety',
  asyncHandler(async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawId =
      typeof req.query.id === 'string' && req.query.id
        ? req.query.id
        : body.id;
    const { id: _ignored, ...rest } = body;
    await updatePrecautionById(req.authUser!.id, rawId, rest, res);
  })
);
router.delete(
  '/safety',
  asyncHandler(async (req, res) => {
    await deletePrecautionById(req.authUser!.id, req.query.id, res);
  })
);

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const settings = await withUserContext(
      { id: user.id, role: 'admin' },
      async (client) => getAdminSettings(client)
    );
    res.status(200).json({ settings });
  })
);

const updateSettingsHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const parsed = updateAdminSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error, 'Invalid settings update');
    return;
  }

  const input = parsed.data;
  const updatedSettings = await withUserContext(
    { id: user.id, role: 'admin' },
    async (client) => {
      const current = await getAdminSettings(client);

      if (input.risk_thresholds) {
        const merged = { ...current.risk_thresholds, ...input.risk_thresholds };
        if (
          merged.high_max_km > merged.medium_max_km ||
          merged.medium_max_km > merged.low_max_km
        ) {
          throw new Error('INVALID_THRESHOLD_ORDER');
        }
        await client.query(
          `
          INSERT INTO admin_settings (setting_name, setting_value)
          VALUES ('risk_thresholds', $1::jsonb)
          ON CONFLICT (setting_name) DO UPDATE SET setting_value = EXCLUDED.setting_value
          `,
          [JSON.stringify(merged)]
        );
      }

      if (input.report_expiration) {
        const merged = { ...current.report_expiration, ...input.report_expiration };
        await client.query(
          `
          INSERT INTO admin_settings (setting_name, setting_value)
          VALUES ('report_expiration', $1::jsonb)
          ON CONFLICT (setting_name) DO UPDATE SET setting_value = EXCLUDED.setting_value
          `,
          [JSON.stringify(merged)]
        );
      }

      if (input.notification_settings) {
        const merged = {
          ...current.notification_settings,
          ...input.notification_settings,
        };
        await client.query(
          `
          INSERT INTO admin_settings (setting_name, setting_value)
          VALUES ('notification_settings', $1::jsonb)
          ON CONFLICT (setting_name) DO UPDATE SET setting_value = EXCLUDED.setting_value
          `,
          [JSON.stringify(merged)]
        );
      }

      if (input.emergency_contacts) {
        const value = {
          ...input.emergency_contacts,
          is_configured:
            input.emergency_contacts.contacts.length > 0
              ? input.emergency_contacts.is_configured
              : false,
        };
        await client.query(
          `
          INSERT INTO admin_settings (setting_name, setting_value)
          VALUES ('emergency_contacts', $1::jsonb)
          ON CONFLICT (setting_name) DO UPDATE SET setting_value = EXCLUDED.setting_value
          `,
          [JSON.stringify(value)]
        );
      }

      return getAdminSettings(client);
    }
  ).catch((err: unknown) => {
    if (err instanceof Error && err.message === 'INVALID_THRESHOLD_ORDER') {
      return null;
    }
    throw err;
  });

  if (!updatedSettings) {
    res.status(400).json({
      error:
        'Risk thresholds must satisfy high_max_km <= medium_max_km <= low_max_km.',
      code: 'INVALID_THRESHOLDS',
    });
    return;
  }

  res.status(200).json({ settings: updatedSettings });
});

router.put('/settings', updateSettingsHandler);
router.patch('/settings', updateSettingsHandler);

router.post(
  '/announcements',
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const parsed = adminAnnouncementSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid announcement payload');
      return;
    }

    const input = parsed.data;
    const fullMessage = `${input.title}: ${input.message}`;

    const { createdNotifications, pushEnabledByAdmin } = await withUserContext(
      { id: user.id, role: 'admin' },
      async (client) => {
        const settings = await getAdminSettings(client);
        const params: unknown[] = [];
        const villageFilter = input.village
          ? (params.push(input.village),
            `AND LOWER(village) = LOWER($${params.length})`)
          : '';

        const farmersRes = await client.query(
          `
          SELECT id, push_enabled, push_subscription
          FROM users
          WHERE role = 'farmer' AND is_active = TRUE ${villageFilter}
          `,
          params
        );

        const items: Array<{
          notification: NotificationItem;
          pushEnabled: boolean;
          pushSubscription: unknown;
        }> = [];

        for (const farmer of farmersRes.rows) {
          const pushStatus =
            settings.notification_settings.push_enabled &&
            farmer.push_enabled &&
            farmer.push_subscription
              ? 'pending'
              : 'skipped';

          const ins = await client.query(
            `
            INSERT INTO notifications (
              user_id,
              report_id,
              notification_type,
              risk_level,
              distance_km,
              message,
              push_status
            )
            VALUES ($1, NULL, 'safety_announcement', $2, NULL, $3, $4)
            RETURNING *
            `,
            [farmer.id, input.risk_level, fullMessage, pushStatus]
          );

          if (ins.rows[0]) {
            items.push({
              notification: mapNotificationRow(ins.rows[0]),
              pushEnabled: Boolean(farmer.push_enabled),
              pushSubscription: farmer.push_subscription ?? null,
            });
          }
        }

        return {
          createdNotifications: items,
          pushEnabledByAdmin: settings.notification_settings.push_enabled,
        };
      }
    );

    for (const item of createdNotifications) {
      emitToUser(item.notification.user_id, {
        type: 'notification:created',
        payload: item.notification,
      });

      if (pushEnabledByAdmin && item.pushEnabled && item.pushSubscription) {
        const pushRes = await sendWebPushNotification(item.pushSubscription, {
          title: `WildGuard Safety Announcement: ${input.title}`,
          body: input.message,
          url: '/notifications',
          riskLevel: input.risk_level as RiskLevel,
        });
        await withUserContext({ id: user.id, role: 'admin' }, async (client) => {
          await client.query(`UPDATE notifications SET push_status = $1 WHERE id = $2`, [
            pushRes.status,
            item.notification.id,
          ]);
        });
      }
    }

    res.status(201).json({
      message: 'Safety announcement broadcast successfully.',
      recipients_count: createdNotifications.length,
    });
  })
);

export default router;
