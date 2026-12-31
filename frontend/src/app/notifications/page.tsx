'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import { AppShell, useAuth } from '@/components/layout';
import { AlertBanner, Button } from '@/components/ui';
import {
  NotificationsFeed,
  type SseConnectionState,
} from '@/components/notifications/NotificationsFeed';
import {
  PushNotificationToggle,
  type BrowserPushPermission,
} from '@/components/notifications/PushNotificationToggle';
import { notificationsApi, profileApi } from '@/lib/client-api';
import type { NotificationItem, ReportStatus } from '@/types';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function NotificationsPageInner() {
  const router = useRouter();
  const { refreshUnreadCount } = useAuth();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [pushEnabled, setPushEnabled] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [markingId, setMarkingId] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState<boolean>(false);
  const [sseState, setSseState] = useState<SseConnectionState>('connecting');

  // Browser Push state
  const [pushSupported, setPushSupported] = useState<boolean>(false);
  const [permission, setPermission] =
    useState<BrowserPushPermission>('unsupported');
  const [pushProcessing, setPushProcessing] = useState<boolean>(false);
  const [pushStatusMessage, setPushStatusMessage] = useState<string | null>(null);
  const [pushErrorMessage, setPushErrorMessage] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationsApi.list({ limit: 100 });
      setNotifications(res.notifications ?? []);
      setUnreadCount(res.unread_count ?? 0);
      setPushEnabled(Boolean(res.push_enabled));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load notifications.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  // Check browser push support & permission
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    ) {
      setPushSupported(true);
      setPermission(Notification.permission as BrowserPushPermission);
    } else {
      setPushSupported(false);
      setPermission('unsupported');
    }
  }, []);

  // Real-time SSE listener (/api/notifications/stream)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
      setSseState('offline');
      return;
    }

    setSseState('connecting');
    const es = new EventSource(notificationsApi.streamUrl, {
      withCredentials: true,
    });

    const handleNotificationCreated = (rawData: string) => {
      try {
        const parsed = JSON.parse(rawData) as
          | NotificationItem
          | { type?: string; payload?: unknown };
        const item =
          'type' in parsed && parsed.type === 'notification:created'
            ? (parsed.payload as NotificationItem)
            : (parsed as NotificationItem);

        if (!item || !item.id) return;

        setNotifications((prev) => {
          if (prev.some((n) => n.id === item.id)) return prev;
          return [item, ...prev];
        });
        if (!item.is_read) {
          setUnreadCount((prev) => prev + 1);
          void refreshUnreadCount();
        }
      } catch {
        // ignore malformed SSE event
      }
    };

    const handleReportUpdated = (rawData: string) => {
      try {
        const parsed = JSON.parse(rawData) as {
          report_id?: string;
          status?: ReportStatus;
          payload?: { report_id?: string; status?: ReportStatus };
        };
        const payload = parsed.payload ?? parsed;
        if (!payload.report_id || !payload.status) return;
        setNotifications((prev) =>
          prev.map((n) =>
            n.report_id === payload.report_id && n.report_summary
              ? {
                  ...n,
                  report_summary: {
                    ...n.report_summary,
                    status: payload.status as ReportStatus,
                  },
                }
              : n
          )
        );
      } catch {
        // ignore malformed SSE event
      }
    };

    es.onopen = () => {
      setSseState('connected');
    };

    es.onerror = () => {
      setSseState(
        es.readyState === EventSource.CLOSED ? 'offline' : 'reconnecting'
      );
    };

    es.addEventListener('notification:created', (e) =>
      handleNotificationCreated((e as MessageEvent<string>).data)
    );
    es.addEventListener('report:updated', (e) =>
      handleReportUpdated((e as MessageEvent<string>).data)
    );
    es.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data) as { type?: string };
        if (parsed.type === 'notification:created') {
          handleNotificationCreated(e.data);
        } else if (parsed.type === 'report:updated') {
          handleReportUpdated(e.data);
        }
      } catch {
        // ignore heartbeat or comments
      }
    };

    return () => {
      es.close();
    };
  }, [refreshUnreadCount]);

  const handleMarkRead = async (id: string) => {
    setMarkingId(id);
    try {
      const res = await notificationsApi.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
      setUnreadCount(res.unread_count);
      await refreshUnreadCount();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to mark notification as read.'
      );
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setIsMarkingAll(true);
    try {
      const res = await notificationsApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(res.unread_count ?? 0);
      await refreshUnreadCount();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to mark all notifications as read.'
      );
    } finally {
      setIsMarkingAll(false);
    }
  };

  const handleEnablePush = async () => {
    setPushProcessing(true);
    setPushStatusMessage(null);
    setPushErrorMessage(null);

    try {
      if (!pushSupported) {
        throw new Error('Browser push notifications are not supported here.');
      }

      const perm = await Notification.requestPermission();
      setPermission(perm as BrowserPushPermission);
      if (perm !== 'granted') {
        throw new Error(
          'Notification permission was not granted by your browser.'
        );
      }

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        throw new Error(
          'Browser push is not configured on this server (missing VAPID public key).'
        );
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Browser returned an incomplete push subscription.');
      }

      await profileApi.savePushSubscription({
        subscription: {
          endpoint: json.endpoint,
          expirationTime: json.expirationTime ?? null,
          keys: {
            p256dh: json.keys.p256dh,
            auth: json.keys.auth,
          },
        },
      });

      setPushEnabled(true);
      setPushStatusMessage('Browser push notifications enabled.');
    } catch (err) {
      setPushEnabled(false);
      setPushErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to enable browser push notifications.'
      );
    } finally {
      setPushProcessing(false);
    }
  };

  const handleDisablePush = async () => {
    setPushProcessing(true);
    setPushStatusMessage(null);
    setPushErrorMessage(null);

    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration('/sw.js');
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          await sub.unsubscribe();
        }
      }
      await profileApi.deletePushSubscription();
      setPushEnabled(false);
      setPushStatusMessage('Browser push notifications disabled.');
    } catch (err) {
      setPushErrorMessage(
        err instanceof Error
          ? err.message
          : 'Could not cleanly unsubscribe push notifications.'
      );
    } finally {
      setPushProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadNotifications()}
          loading={loading}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Sync Notifications
        </Button>
      </div>

      <PushNotificationToggle
        supported={pushSupported}
        permission={permission}
        pushEnabled={pushEnabled}
        isProcessing={pushProcessing}
        statusMessage={pushStatusMessage}
        errorMessage={pushErrorMessage}
        onEnable={handleEnablePush}
        onDisable={handleDisablePush}
      />

      {error && (
        <AlertBanner
          variant="danger"
          title="Notification Sync Error"
          message={error}
          onDismiss={() => setError(null)}
        />
      )}

      <NotificationsFeed
        notifications={notifications}
        unreadCount={unreadCount}
        sseState={sseState}
        isLoading={loading}
        isMarkingAll={isMarkingAll}
        markingId={markingId}
        onMarkRead={handleMarkRead}
        onMarkAllRead={handleMarkAllRead}
        onOpenReport={(reportId) =>
          router.push(`/community?reportId=${encodeURIComponent(reportId)}`)
        }
      />
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <AppShell
      title="Notifications Centre"
      description="Real-time 10 km wildlife intrusion alerts, community confirmations, resolved updates, and official safety announcements."
    >
      <NotificationsPageInner />
    </AppShell>
  );
}
