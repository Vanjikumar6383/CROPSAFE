import { Router } from 'express';
import { withUserContext } from '@/lib/db';
import {
  getUnreadNotificationCount,
  mapNotificationRow,
} from '@/lib/notifications';
import { subscribeUserEvents } from '@/lib/realtime';
import { parseUuidParam } from '@/lib/validators/common';
import {
  asyncHandler,
  requireAuth,
  type AuthenticatedRequest,
} from '@/middleware/auth';

const router = Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const unreadOnly = req.query.unread === 'true';
    const rawLimit = Number(req.query.limit || '50');
    const limit = Number.isFinite(rawLimit)
      ? Math.min(200, Math.max(1, Math.trunc(rawLimit)))
      : 50;

    const data = await withUserContext({ id: user.id, role: user.role }, async (client) => {
      const unreadFilter = unreadOnly ? 'AND n.is_read = FALSE' : '';
      const result = await client.query(
        `
        SELECT
          n.id,
          n.user_id,
          n.report_id,
          n.notification_type,
          n.risk_level,
          n.distance_km,
          n.message,
          n.is_read,
          n.push_status,
          n.created_at,
          wr.animal_type AS report_animal_type,
          wr.location_name AS report_location_name,
          wr.village AS report_village,
          wr.status AS report_status,
          wr.reported_at AS report_reported_at,
          wr.latitude AS report_latitude,
          wr.longitude AS report_longitude
        FROM notifications n
        LEFT JOIN wildlife_reports wr ON wr.id = n.report_id
        WHERE n.user_id = $1
          ${unreadFilter}
        ORDER BY n.created_at DESC
        LIMIT $2
        `,
        [user.id, limit]
      );

      const unreadCount = await getUnreadNotificationCount(client, user.id);
      return {
        notifications: result.rows.map(mapNotificationRow),
        unread_count: unreadCount,
        push_enabled: user.push_enabled,
      };
    });

    res.status(200).json(data);
  })
);

router.get('/stream', requireAuth, (req: AuthenticatedRequest, res) => {
  const user = req.authUser!;

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let closed = false;

  const sendEvent = (eventName: string, data: unknown) => {
    if (closed) return;
    try {
      res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      cleanup();
    }
  };

  sendEvent('connected', {
    user_id: user.id,
    timestamp: new Date().toISOString(),
  });

  const unsubscribe = subscribeUserEvents(user.id, (event) => {
    sendEvent(event.type, event.payload);
  });

  const heartbeat = setInterval(() => {
    sendEvent('heartbeat', { ts: new Date().toISOString() });
  }, 25_000);

  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(heartbeat);
    unsubscribe();
    try {
      res.end();
    } catch {
      // Stream already closed
    }
  };

  req.on('close', cleanup);
});

router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const markedCount = await withUserContext(
      { id: user.id, role: user.role },
      async (client) => {
        const result = await client.query(
          `UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE`,
          [user.id]
        );
        return result.rowCount ?? 0;
      }
    );

    res.status(200).json({ marked_count: markedCount, unread_count: 0 });
  })
);

router.patch(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = req.authUser!;
    const notificationId = parseUuidParam(req.params.id);
    if (!notificationId) {
      res.status(400).json({ error: 'Invalid notification ID', code: 'INVALID_ID' });
      return;
    }

    const result = await withUserContext({ id: user.id, role: user.role }, async (client) => {
      const updatedRes = await client.query(
        `
        UPDATE notifications
        SET is_read = TRUE
        WHERE id = $1 AND user_id = $2
        RETURNING *
        `,
        [notificationId, user.id]
      );
      const row = updatedRes.rows[0];
      if (!row) return null;

      const unreadCount = await getUnreadNotificationCount(client, user.id);
      return {
        notification: mapNotificationRow(row),
        unread_count: unreadCount,
      };
    });

    if (!result) {
      res.status(404).json({ error: 'Notification not found', code: 'NOT_FOUND' });
      return;
    }

    res.status(200).json(result);
  })
);

export default router;
