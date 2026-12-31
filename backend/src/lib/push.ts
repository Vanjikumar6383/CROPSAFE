import webpush, { PushSubscription } from 'web-push';
import type { PushStatus, RiskLevel } from '@/types';

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@wildguard.local';

  if (!publicKey || !privateKey) {
    return false;
  }

  try {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfigured = true;
    return true;
  } catch (err) {
    console.warn('[WildGuard Push] Invalid VAPID configuration:', err);
    return false;
  }
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url: string;
  reportId?: string | null;
  riskLevel?: RiskLevel;
}

export interface PushSendResult {
  status: PushStatus;
  error?: string;
}

function isValidPushSubscription(sub: unknown): sub is PushSubscription {
  if (!sub || typeof sub !== 'object') return false;
  const candidate = sub as Record<string, unknown>;
  if (typeof candidate.endpoint !== 'string' || !candidate.endpoint) return false;
  const keys = candidate.keys as Record<string, unknown> | undefined;
  return (
    Boolean(keys) &&
    typeof keys?.p256dh === 'string' &&
    typeof keys?.auth === 'string'
  );
}

/**
 * Attempts Web Push delivery when VAPID keys & subscription exist.
 * Never throws: returns 'failed' or 'skipped' so callers always retain the
 * in-app notification in PostgreSQL.
 */
export async function sendWebPushNotification(
  subscription: unknown,
  payload: PushNotificationPayload
): Promise<PushSendResult> {
  if (!isValidPushSubscription(subscription)) {
    return { status: 'skipped' };
  }

  if (!ensureVapidConfigured()) {
    return { status: 'skipped', error: 'VAPID keys not configured' };
  }

  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload), {
      TTL: 3600,
    });
    return { status: 'sent' };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Push delivery failed';
    console.warn('[WildGuard Push] Delivery failed (in-app alert retained):', message);
    return { status: 'failed', error: message };
  }
}

/**
 * Optional configurable SMS hook. Disabled by default (SMS_ENABLED !== 'true').
 */
export async function sendSmsHookIfEnabled(
  phone: string,
  message: string,
  adminSmsEnabled: boolean
): Promise<{ attempted: boolean; sent: boolean }> {
  const envEnabled = process.env.SMS_ENABLED === 'true';
  if (!envEnabled || !adminSmsEnabled) {
    return { attempted: false, sent: false };
  }

  const provider = process.env.SMS_PROVIDER?.trim();
  const apiKey = process.env.SMS_API_KEY?.trim();
  if (!provider || !apiKey) {
    console.warn(
      '[WildGuard SMS] SMS_ENABLED is true but SMS_PROVIDER or SMS_API_KEY is missing.'
    );
    return { attempted: false, sent: false };
  }

  // Provider adapter hook point: log sanitized dispatch without leaking secrets.
  console.info(
    `[WildGuard SMS] Hook invoked via provider=${provider} to=${phone.slice(0, 4)}*** (${message.length} chars)`
  );
  return { attempted: true, sent: true };
}
