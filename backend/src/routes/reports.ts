import { Router } from 'express';
import { withUserContext } from '@/lib/db';
import {
  detectDuplicateSighting,
  expireStaleReports,
  fetchPrivacySafeReports,
  fetchReportConfirmationsHistory,
} from '@/lib/geo';
import {
  dispatchAlertsForReport,
  notifyWatchersOnReportStatusChange,
} from '@/lib/notifications';
import { checkRateLimit, sendRateLimitExceeded } from '@/lib/rate-limit';
import { fetchSafetyPrecautionsBundle, getAdminSettings } from '@/lib/risk';
import { parseUuidParam, sendValidationError } from '@/lib/validators/common';
import {
  createConfirmationSchema,
  createReportSchema,
  reportsQuerySchema,
  updateReportSchema,
} from '@/lib/validators/reports';
import { asyncHandler, requireAuth } from '@/middleware/auth';
import type { AnimalType, ConfirmationType, ReportStatus, RiskLevel } from '@/types';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const qInput: Record<string, string | undefined> = {
      animal_type: typeof req.query.animal_type === 'string' && req.query.animal_type ? req.query.animal_type : undefined,
      village: typeof req.query.village === 'string' && req.query.village ? req.query.village : undefined,
      date_from: typeof req.query.date_from === 'string' && req.query.date_from ? req.query.date_from : undefined,
      date_to: typeof req.query.date_to === 'string' && req.query.date_to ? req.query.date_to : undefined,
      risk_level: typeof req.query.risk_level === 'string' && req.query.risk_level ? req.query.risk_level : undefined,
      status: typeof req.query.status === 'string' && req.query.status ? req.query.status : undefined,
      mine: typeof req.query.mine === 'string' && req.query.mine ? req.query.mine : undefined,
      limit: typeof req.query.limit === 'string' && req.query.limit ? req.query.limit : undefined,
      offset: typeof req.query.offset === 'string' && req.query.offset ? req.query.offset : undefined,
    };

    const parsed = reportsQuerySchema.safeParse(qInput);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid report filter parameters');
      return;
    }

    const q = parsed.data;
    const data = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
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
        mine: q.mine,
        limit: q.limit,
        offset: q.offset,
      });
    });

    res.status(200).json(data);
  })
);

router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const rl = checkRateLimit(`reports:create:${user.id}`, 30, 15 * 60 * 1000);
    if (!rl.allowed) {
      sendRateLimitExceeded(res, rl.retryAfterSeconds);
      return;
    }

    const parsed = createReportSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid sighting report data');
      return;
    }

    const input = parsed.data;
    const reportedAt = input.reported_at ? new Date(input.reported_at) : new Date();
    if (reportedAt.getTime() > Date.now() + 15 * 60 * 1000) {
      res.status(400).json({
        error: 'Sighting date/time cannot be in the future.',
        code: 'INVALID_REPORTED_AT',
      });
      return;
    }

    const outcome = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
      await expireStaleReports(client);
      const settings = await getAdminSettings(client);

      const dup = await detectDuplicateSighting(client, {
        animalType: input.animal_type as AnimalType,
        latitude: input.latitude,
        longitude: input.longitude,
        windowMinutes: 5,
        radiusMeters: 200,
      });

      if (dup && dup.reporter_id === user.id) {
        return { duplicateConflict: dup.id as string };
      }

      const expirationHours =
        settings.report_expiration.default_expiration_hours || 24;
      const expiresAt = new Date(
        reportedAt.getTime() + expirationHours * 60 * 60 * 1000
      );

      const insertRes = await client.query(
        `
        INSERT INTO wildlife_reports (
          reporter_id,
          animal_type,
          animal_count,
          latitude,
          longitude,
          location_name,
          village,
          movement_direction,
          description,
          image_url,
          reported_at,
          status,
          expires_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'Unverified', $12)
        RETURNING id
        `,
        [
          user.id,
          input.animal_type,
          input.animal_count,
          input.latitude,
          input.longitude,
          input.location_name || null,
          input.village || user.village || null,
          input.movement_direction || null,
          input.description || null,
          input.image_url || null,
          reportedAt.toISOString(),
          expiresAt.toISOString(),
        ]
      );

      const reportId = String(insertRes.rows[0].id);
      const { reports } = await fetchPrivacySafeReports(client, {
        viewerUserId: user.id,
        thresholds: settings.risk_thresholds,
        reportId,
        limit: 1,
        offset: 0,
      });
      const safety = await fetchSafetyPrecautionsBundle(
        client,
        input.animal_type as AnimalType
      );

      return {
        report: {
          ...reports[0],
          safety_precautions: [...safety.precautions, ...safety.general_precautions],
          emergency_contacts: safety.emergency_contacts,
        },
      };
    });

    if ('duplicateConflict' in outcome) {
      res.status(409).json({
        error: 'You already submitted a similar sighting at this location moments ago.',
        code: 'DUPLICATE_SIGHTING',
        existing_report_id: outcome.duplicateConflict,
      });
      return;
    }

    const dispatch = await dispatchAlertsForReport({
      id: outcome.report.id,
      reporter_id: user.id,
      animal_type: outcome.report.animal_type,
      animal_count: outcome.report.animal_count,
      latitude: outcome.report.latitude,
      longitude: outcome.report.longitude,
      location_name: outcome.report.location_name,
      village: outcome.report.village,
      reported_at: outcome.report.reported_at,
      status: outcome.report.status,
    });

    res.status(201).json({
      report: outcome.report,
      alerts_dispatched: dispatch.alerts_dispatched,
      push_sent: dispatch.push_sent,
      push_failed: dispatch.push_failed,
    });
  })
);

router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const reportId = parseUuidParam(req.params.id);
    if (!reportId) {
      res.status(400).json({ error: 'Invalid report ID', code: 'INVALID_ID' });
      return;
    }

    const result = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
      await expireStaleReports(client);
      const settings = await getAdminSettings(client);
      const { reports } = await fetchPrivacySafeReports(client, {
        viewerUserId: user.id,
        thresholds: settings.risk_thresholds,
        reportId,
        limit: 1,
        offset: 0,
      });
      const baseReport = reports[0];
      if (!baseReport) return null;

      const safety = await fetchSafetyPrecautionsBundle(client, baseReport.animal_type);
      const confirmationsHistory = await fetchReportConfirmationsHistory(
        client,
        reportId
      );

      return {
        report: {
          ...baseReport,
          safety_precautions: [...safety.precautions, ...safety.general_precautions],
          emergency_contacts: safety.emergency_contacts,
        },
        confirmations_history: confirmationsHistory,
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Wildlife report not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json(result);
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const reportId = parseUuidParam(req.params.id);
    if (!reportId) {
      res.status(400).json({ error: 'Invalid report ID', code: 'INVALID_ID' });
      return;
    }

    const parsed = updateReportSchema.safeParse(req.body);
    if (!parsed.success) {
      sendValidationError(res, parsed.error, 'Invalid report update data');
      return;
    }

    const input = parsed.data;
    const outcome = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
      const existingRes = await client.query(
        `SELECT id, reporter_id, animal_type, location_name, village, status FROM wildlife_reports WHERE id = $1 LIMIT 1`,
        [reportId]
      );
      const existing = existingRes.rows[0];
      if (!existing) {
        return { error: 'NOT_FOUND' as const };
      }

      if (existing.reporter_id !== user.id && user.role !== 'admin') {
        return { error: 'FORBIDDEN' as const };
      }

      const setClauses: string[] = [];
      const values: unknown[] = [];

      if (input.animal_count !== undefined) {
        values.push(input.animal_count);
        setClauses.push(`animal_count = $${values.length}`);
      }
      if (input.movement_direction !== undefined) {
        values.push(input.movement_direction);
        setClauses.push(`movement_direction = $${values.length}`);
      }
      if (input.description !== undefined) {
        values.push(input.description);
        setClauses.push(`description = $${values.length}`);
      }
      if (input.location_name !== undefined) {
        values.push(input.location_name);
        setClauses.push(`location_name = $${values.length}`);
      }
      if (input.status !== undefined) {
        values.push(input.status);
        setClauses.push(`status = $${values.length}`);
      }

      values.push(reportId);
      await client.query(
        `UPDATE wildlife_reports SET ${setClauses.join(', ')} WHERE id = $${values.length}`,
        values
      );

      const settings = await getAdminSettings(client);
      const { reports } = await fetchPrivacySafeReports(client, {
        viewerUserId: user.id,
        thresholds: settings.risk_thresholds,
        reportId,
        limit: 1,
        offset: 0,
      });
      const baseReport = reports[0];
      const safety = await fetchSafetyPrecautionsBundle(client, baseReport.animal_type);

      return {
        previousStatus: String(existing.status) as ReportStatus,
        report: {
          ...baseReport,
          safety_precautions: [...safety.precautions, ...safety.general_precautions],
          emergency_contacts: safety.emergency_contacts,
        },
      };
    });

    if ('error' in outcome) {
      if (outcome.error === 'NOT_FOUND') {
        res.status(404).json({ error: 'Wildlife report not found', code: 'NOT_FOUND' });
        return;
      }
      res.status(403).json({
        error: 'You cannot edit another farmer’s original report details.',
        code: 'FORBIDDEN',
      });
      return;
    }

    if (input.status && input.status !== outcome.previousStatus) {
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

const confirmHandler = asyncHandler(async (req, res) => {
  const user = req.authUser!;
  const reportId = parseUuidParam(req.params.id);
  if (!reportId) {
    res.status(400).json({ error: 'Invalid report ID', code: 'INVALID_ID' });
    return;
  }

  const parsed = createConfirmationSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error, 'Invalid confirmation request');
    return;
  }

  const input = parsed.data;
  const outcome = await withUserContext({ id: user.id, role: 'system' }, async (client) => {
    await expireStaleReports(client);

    const reportRes = await client.query(
      `SELECT id, reporter_id, animal_type, location_name, village, status FROM wildlife_reports WHERE id = $1 LIMIT 1`,
      [reportId]
    );
    const reportRow = reportRes.rows[0];
    if (!reportRow) {
      return { error: 'NOT_FOUND' as const };
    }

    const currentStatus = String(reportRow.status) as ReportStatus;
    if (currentStatus === 'Expired') {
      return { error: 'EXPIRED' as const };
    }

    const confirmRes = await client.query(
      `
      INSERT INTO report_confirmations (report_id, user_id, confirmation_type, notes)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (report_id, user_id) DO UPDATE
      SET confirmation_type = EXCLUDED.confirmation_type,
          notes = EXCLUDED.notes,
          created_at = NOW()
      RETURNING id, report_id, user_id, confirmation_type, notes, created_at
      `,
      [reportId, user.id, input.confirmation_type, input.notes || null]
    );

    const countsRes = await client.query(
      `
      SELECT
        COALESCE(SUM(CASE WHEN confirmation_type = 'still_present' THEN 1 ELSE 0 END), 0)::int AS still_present,
        COALESCE(SUM(CASE WHEN confirmation_type = 'no_longer_seen' THEN 1 ELSE 0 END), 0)::int AS no_longer_seen,
        COALESCE(SUM(CASE WHEN confirmation_type = 'incorrect_or_duplicate' THEN 1 ELSE 0 END), 0)::int AS incorrect_or_duplicate
      FROM report_confirmations
      WHERE report_id = $1
      `,
      [reportId]
    );

    const counts = countsRes.rows[0];
    const stillPresent = Number(counts.still_present ?? 0);
    const noLongerSeen = Number(counts.no_longer_seen ?? 0);
    const incorrectOrDup = Number(counts.incorrect_or_duplicate ?? 0);

    let nextStatus: ReportStatus = currentStatus;
    if (input.confirmation_type === 'still_present') {
      if (currentStatus === 'Unverified' || currentStatus === 'Resolved') {
        nextStatus = 'Community Confirmed';
      }
    } else if (input.confirmation_type === 'no_longer_seen') {
      if (
        (currentStatus === 'Unverified' || currentStatus === 'Community Confirmed') &&
        noLongerSeen >= 2 &&
        noLongerSeen > stillPresent
      ) {
        nextStatus = 'Resolved';
      }
    } else if (input.confirmation_type === 'incorrect_or_duplicate') {
      if (
        currentStatus === 'Unverified' &&
        incorrectOrDup >= 2 &&
        incorrectOrDup > stillPresent
      ) {
        nextStatus = 'False Report';
      }
    }

    if (nextStatus !== currentStatus) {
      await client.query(`UPDATE wildlife_reports SET status = $1 WHERE id = $2`, [
        nextStatus,
        reportId,
      ]);
    }

    const confRow = confirmRes.rows[0];
    return {
      previousStatus: currentStatus,
      animalType: reportRow.animal_type as AnimalType,
      locationLabel:
        (reportRow.location_name as string | null) ||
        (reportRow.village as string | null) ||
        'reported area',
      confirmation: {
        id: String(confRow.id),
        report_id: String(confRow.report_id),
        user_id: String(confRow.user_id),
        user_name: user.full_name,
        confirmation_type: confRow.confirmation_type as ConfirmationType,
        notes: confRow.notes ? String(confRow.notes) : null,
        created_at:
          confRow.created_at instanceof Date
            ? confRow.created_at.toISOString()
            : String(confRow.created_at),
      },
      updated_status: nextStatus,
      confirmations: {
        still_present: stillPresent,
        no_longer_seen: noLongerSeen,
        incorrect_or_duplicate: incorrectOrDup,
        user_confirmation: input.confirmation_type as ConfirmationType,
      },
    };
  });

  if ('error' in outcome) {
    if (outcome.error === 'NOT_FOUND') {
      res.status(404).json({ error: 'Wildlife report not found', code: 'NOT_FOUND' });
      return;
    }
    res.status(400).json({
      error: 'Cannot confirm an expired sighting report.',
      code: 'REPORT_EXPIRED',
    });
    return;
  }

  if (outcome.updated_status !== outcome.previousStatus) {
    await notifyWatchersOnReportStatusChange({
      reportId,
      actorUserId: user.id,
      animalType: outcome.animalType,
      locationLabel: outcome.locationLabel,
      newStatus: outcome.updated_status,
    });
  }

  res.status(201).json({
    confirmation: outcome.confirmation,
    updated_status: outcome.updated_status,
    confirmations: outcome.confirmations,
  });
});

router.post('/:id/confirmations', requireAuth, confirmHandler);
router.post('/:id/confirm', requireAuth, confirmHandler);

export default router;
