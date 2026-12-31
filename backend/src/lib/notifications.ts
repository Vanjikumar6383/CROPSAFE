import type { PoolClient } from 'pg';
import { withUserContext } from '@/lib/db';
import { countRecurringSightings, findNearbyFarmsForSighting } from '@/lib/geo';
import { sendSmsHookIfEnabled, sendWebPushNotification } from '@/lib/push';
import { broadcastToConnectedUsers, emitToUser } from '@/lib/realtime';
import { assessProximityRisk, getAdminSettings } from '@/lib/risk';
import type {
  AnimalType,
  NotificationItem,
  NotificationType,
  PushStatus,
  ReportStatus,
  RiskLevel,
} from '@/types';

export interface AlertDispatchSummary {
  alerts_dispatched: number;
  push_sent: number;
  push_failed: number;
}

export function mapNotificationRow(row: Record<string, unknown>): NotificationItem {
  const item: NotificationItem = {
    id: String(row.id),
    user_id: String(row.user_id),
    report_id: row.report_id ? String(row.report_id) : null,
    notification_type: row.notification_type as NotificationType,
    risk_level: row.risk_level as RiskLevel,
    distance_km:
      row.distance_km !== null && row.distance_km !== undefined
        ? Number(row.distance_km)
        : null,
    message: String(row.message),
    is_read: Boolean(row.is_read),
    push_status: row.push_status as PushStatus,
    created_at:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };

  if (row.report_animal_type) {
    item.report_summary = {
      animal_type: row.report_animal_type as AnimalType,
      location_name: row.report_location_name ? String(row.report_location_name) : null,
      village: row.report_village ? String(row.report_village) : null,
      status: row.report_status as ReportStatus,
      reported_at:
        row.report_reported_at instanceof Date
          ? row.report_reported_at.toISOString()
          : String(row.report_reported_at),
      latitude: Number(row.report_latitude),
      longitude: Number(row.report_longitude),
    };
  } else if (row.report_id === null) {
    item.report_summary = null;
  }

  return item;
}

interface ReportDispatchInput {
  id: string;
  reporter_id: string;
  animal_type: AnimalType;
  animal_count: number;
  latitude: number;
  longitude: number;
  location_name: string | null;
  village: string | null;
  reported_at: string;
  status: ReportStatus;
}

/**
 * Automatic 10 km Wildlife Alert Dispatcher:
 * 1. Finds all active farmers with a consented farm within 10 km using PostGIS.
 * 2. Computes proximity risk per farmer's closest matching farm.
 * 3. Inserts in-app notifications with ON CONFLICT (user_id, report_id, notification_type) DO NOTHING.
 * 4. Emits real-time SSE events and attempts Web Push (retaining DB alert if push fails).
 */
export async function dispatchAlertsForReport(
  report: ReportDispatchInput
): Promise<AlertDispatchSummary> {
  const { settings, nearbyFarmers, recurringCount } = await withUserContext(
    { id: report.reporter_id, role: 'system' },
    async (client) => {
      const loadedSettings = await getAdminSettings(client);
      const radiusKm = loadedSettings.risk_thresholds.alert_radius_km || 10;
      const farmers = await findNearbyFarmsForSighting(
        client,
        report.latitude,
        report.longitude,
        radiusKm,
        report.reporter_id
      );
      const recurring = await countRecurringSightings(client, {
        animalType: report.animal_type,
        latitude: report.latitude,
        longitude: report.longitude,
        windowHours: loadedSettings.risk_thresholds.recurring_window_hours,
        excludeReportId: report.id,
      });
      return {
        settings: loadedSettings,
        nearbyFarmers: farmers,
        recurringCount: recurring,
      };
    }
  );

  if (!settings.notification_settings.in_app_enabled || nearbyFarmers.length === 0) {
    return { alerts_dispatched: 0, push_sent: 0, push_failed: 0 };
  }

  const locationLabel =
    report.location_name || report.village || 'near your agricultural area';
  const reportedTimeText = new Date(report.reported_at).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const insertedAlerts: Array<{
    notification: NotificationItem;
    pushEnabled: boolean;
    pushSubscription: unknown;
    phone: string;
  }> = [];

  await withUserContext({ id: report.reporter_id, role: 'system' }, async (client) => {
    for (const farmer of nearbyFarmers) {
      const { risk_level } = assessProximityRisk({
        distanceKm: farmer.distance_km,
        animalType: report.animal_type,
        animalCount: report.animal_count,
        recurringCount,
        reportedAt: report.reported_at,
        status: report.status,
        thresholds: settings.risk_thresholds,
      });

      const unverifiedPrefix =
        report.status === 'Unverified' ? 'Unverified sighting: ' : '';
      const message = `${unverifiedPrefix}${report.animal_count} ${report.animal_type} reported at ${locationLabel} (${farmer.distance_km.toFixed(
        2
      )} km from ${farmer.farm_name}, reported ${reportedTimeText}). Calculated proximity risk: ${risk_level}.`;

      const initialPushStatus: PushStatus =
        settings.notification_settings.push_enabled &&
        farmer.push_enabled &&
        farmer.push_subscription
          ? 'pending'
          : 'skipped';

      const insertRes = await client.query(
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
        VALUES ($1, $2, 'wildlife_alert', $3, $4, $5, $6)
        ON CONFLICT (user_id, report_id, notification_type) DO NOTHING
        RETURNING *
        `,
        [
          farmer.user_id,
          report.id,
          risk_level,
          farmer.distance_km,
          message,
          initialPushStatus,
        ]
      );

      const row = insertRes.rows[0];
      if (!row) continue;

      const notification = mapNotificationRow(row);
      notification.report_summary = {
        animal_type: report.animal_type,
        location_name: report.location_name,
        village: report.village,
        status: report.status,
        reported_at: report.reported_at,
        latitude: report.latitude,
        longitude: report.longitude,
      };

      insertedAlerts.push({
        notification,
        pushEnabled: farmer.push_enabled,
        pushSubscription: farmer.push_subscription,
        phone: farmer.phone,
      });
    }
  });

  let pushSent = 0;
  let pushFailed = 0;

  for (const item of insertedAlerts) {
    emitToUser(item.notification.user_id, {
      type: 'notification:created',
      payload: item.notification,
    });

    if (
      settings.notification_settings.push_enabled &&
      item.pushEnabled &&
      item.pushSubscription
    ) {
      const pushResult = await sendWebPushNotification(item.pushSubscription, {
        title: `WILDLIFE ALERT: ${report.animal_type.toUpperCase()} SIGHTING`,
        body: item.notification.message,
        url: `/alerts?report=${report.id}`,
        reportId: report.id,
        riskLevel: item.notification.risk_level,
      });

      if (pushResult.status === 'sent') pushSent += 1;
      if (pushResult.status === 'failed') pushFailed += 1;

      await updateNotificationPushStatus(item.notification.id, pushResult.status);
      item.notification.push_status = pushResult.status;
    }

    await sendSmsHookIfEnabled(
      item.phone,
      item.notification.message,
      settings.notification_settings.sms_enabled
    );
  }

  return {
    alerts_dispatched: insertedAlerts.length,
    push_sent: pushSent,
    push_failed: pushFailed,
  };
}

async function updateNotificationPushStatus(
  notificationId: string,
  status: PushStatus
): Promise<void> {
  await withUserContext({ id: '', role: 'system' }, async (client) => {
    await client.query(`UPDATE notifications SET push_status = $1 WHERE id = $2`, [
      status,
      notificationId,
    ]);
  });
}

/**
 * Emits community confirmation / resolution notifications to farmers who previously
 * received an alert or confirmed this report (excluding the actor).
 */
export async function notifyWatchersOnReportStatusChange(params: {
  reportId: string;
  actorUserId: string;
  animalType: AnimalType;
  locationLabel: string;
  newStatus: ReportStatus;
}): Promise<void> {
  if (
    params.newStatus !== 'Community Confirmed' &&
    params.newStatus !== 'Resolved'
  ) {
    broadcastToConnectedUsers({
      type: 'report:updated',
      payload: { report_id: params.reportId, status: params.newStatus },
    });
    return;
  }

  const notificationType: NotificationType =
    params.newStatus === 'Community Confirmed'
      ? 'community_confirmation'
      : 'report_resolved';
  const message =
    params.newStatus === 'Community Confirmed'
      ? `Community Confirmed: Farmers confirmed the ${params.animalType} sighting near ${params.locationLabel} is still present.`
      : `Report Resolved: The ${params.animalType} sighting near ${params.locationLabel} has been marked as resolved.`;
  const riskLevel: RiskLevel =
    params.newStatus === 'Community Confirmed' ? 'HIGH' : 'LOW';

  const created: NotificationItem[] = [];

  await withUserContext({ id: params.actorUserId, role: 'system' }, async (client) => {
    const watchersRes = await client.query(
      `
      SELECT DISTINCT n.user_id, n.distance_km
      FROM notifications n
      WHERE n.report_id = $1
        AND n.notification_type = 'wildlife_alert'
        AND n.user_id <> $2
      `,
      [params.reportId, params.actorUserId]
    );

    for (const watcher of watchersRes.rows) {
      const res = await client.query(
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
        VALUES ($1, $2, $3, $4, $5, $6, 'skipped')
        ON CONFLICT (user_id, report_id, notification_type) DO NOTHING
        RETURNING *
        `,
        [
          watcher.user_id,
          params.reportId,
          notificationType,
          riskLevel,
          watcher.distance_km ?? null,
          message,
        ]
      );
      if (res.rows[0]) {
        created.push(mapNotificationRow(res.rows[0]));
      }
    }
  });

  for (const item of created) {
    emitToUser(item.user_id, { type: 'notification:created', payload: item });
  }
  broadcastToConnectedUsers({
    type: 'report:updated',
    payload: { report_id: params.reportId, status: params.newStatus },
  });
}

export async function getUnreadNotificationCount(
  client: PoolClient,
  userId: string
): Promise<number> {
  const res = await client.query(
    `SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return Number(res.rows[0]?.count ?? 0);
}
