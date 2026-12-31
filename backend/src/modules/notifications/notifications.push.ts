import * as webpush from 'web-push';
import pool from '../../config/database';

// ── VAPID setup (called once at startup) ─────────────────────────────────────

export function initWebPush(): void {
  const pub  = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const contact = process.env.VAPID_CONTACT ?? 'mailto:admin@aiexecutive.local';
  if (!pub || !priv) {
    console.warn('[WebPush] VAPID keys not set — browser push disabled');
    return;
  }
  webpush.setVapidDetails(contact, pub, priv);
  console.log('[WebPush] VAPID initialised');
}

// ── Subscription storage ──────────────────────────────────────────────────────

export interface PushSubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth_key: string;
}

export async function saveSubscription(
  userId: string,
  sub: { endpoint: string; keys: { p256dh: string; auth: string } },
  userAgent?: string
): Promise<void> {
  await pool.query(
    `INSERT INTO browser_push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (user_id, endpoint) DO UPDATE
       SET p256dh = EXCLUDED.p256dh,
           auth_key = EXCLUDED.auth_key,
           user_agent = EXCLUDED.user_agent,
           updated_at = NOW()`,
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, userAgent ?? null]
  );
}

export async function deleteSubscription(userId: string, endpoint: string): Promise<void> {
  await pool.query(
    `DELETE FROM browser_push_subscriptions WHERE user_id = $1 AND endpoint = $2`,
    [userId, endpoint]
  );
}

export async function getSubscriptionsForUser(userId: string): Promise<PushSubscriptionRow[]> {
  const res = await pool.query(
    `SELECT * FROM browser_push_subscriptions WHERE user_id = $1`,
    [userId]
  );
  return res.rows;
}

// ── Sending ───────────────────────────────────────────────────────────────────

export interface PushPayload {
  title: string;
  body?: string;
  url?: string;
}

/**
 * Send a push notification to all browser subscriptions for a user.
 * Returns { delivered, failed } counts.
 * Expired/invalid subscriptions (410 Gone) are automatically removed.
 */
export async function sendBrowserPush(
  userId: string,
  payload: PushPayload
): Promise<{ delivered: number; failed: number }> {
  if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) {
    return { delivered: 0, failed: 0 };
  }

  const subs = await getSubscriptionsForUser(userId);
  if (subs.length === 0) return { delivered: 0, failed: 0 };

  let delivered = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
        JSON.stringify(payload),
        { TTL: 3600 }
      );
      delivered++;
    } catch (err: any) {
      // 410 Gone = subscription expired, remove it
      if (err.statusCode === 410) {
        await deleteSubscription(userId, sub.endpoint).catch(() => {});
      }
      failed++;
      console.error(`[WebPush] Failed for user ${userId}:`, err.message);
    }
  }

  return { delivered, failed };
}

// ── Preferences ───────────────────────────────────────────────────────────────

export interface NotificationPreferences {
  user_id: string;
  inapp_enabled: boolean;
  browser_enabled: boolean;
  email_enabled: boolean;
  mobile_enabled: boolean;
  quiet_hours_start: string | null;
  quiet_hours_end: string | null;
  timezone: string;
}

export async function getPreferences(userId: string): Promise<NotificationPreferences> {
  const res = await pool.query(
    `SELECT * FROM notification_preferences WHERE user_id = $1`,
    [userId]
  );
  if (res.rows[0]) return res.rows[0];
  // Return defaults if no row yet
  return {
    user_id: userId,
    inapp_enabled: true,
    browser_enabled: false,
    email_enabled: false,
    mobile_enabled: false,
    quiet_hours_start: null,
    quiet_hours_end: null,
    timezone: 'UTC',
  };
}

export async function upsertPreferences(
  userId: string,
  prefs: Partial<Omit<NotificationPreferences, 'user_id'>>
): Promise<NotificationPreferences> {
  const current = await getPreferences(userId);
  const merged = { ...current, ...prefs };

  await pool.query(
    `INSERT INTO notification_preferences
       (user_id, inapp_enabled, browser_enabled, email_enabled, mobile_enabled,
        quiet_hours_start, quiet_hours_end, timezone)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id) DO UPDATE SET
       inapp_enabled   = EXCLUDED.inapp_enabled,
       browser_enabled = EXCLUDED.browser_enabled,
       email_enabled   = EXCLUDED.email_enabled,
       mobile_enabled  = EXCLUDED.mobile_enabled,
       quiet_hours_start = EXCLUDED.quiet_hours_start,
       quiet_hours_end   = EXCLUDED.quiet_hours_end,
       timezone        = EXCLUDED.timezone,
       updated_at      = NOW()`,
    [userId, merged.inapp_enabled, merged.browser_enabled, merged.email_enabled,
     merged.mobile_enabled, merged.quiet_hours_start, merged.quiet_hours_end, merged.timezone]
  );
  return merged as NotificationPreferences;
}

// ── Per-channel delivery tracking ─────────────────────────────────────────────

export type DeliveryChannel = 'inapp' | 'browser' | 'email' | 'mobile';
export type DeliveryStatus = 'pending' | 'delivered' | 'failed' | 'skipped';

export async function recordDelivery(
  notificationId: string,
  channel: DeliveryChannel,
  status: DeliveryStatus,
  errorMessage?: string
): Promise<void> {
  await pool.query(
    `INSERT INTO notification_deliveries
       (notification_id, channel, status, attempted_at, delivered_at, error_message)
     VALUES ($1, $2, $3, NOW(), $4, $5)
     ON CONFLICT (notification_id, channel) DO UPDATE SET
       status        = EXCLUDED.status,
       attempted_at  = EXCLUDED.attempted_at,
       delivered_at  = EXCLUDED.delivered_at,
       error_message = EXCLUDED.error_message`,
    [
      notificationId,
      channel,
      status,
      status === 'delivered' ? new Date().toISOString() : null,
      errorMessage ?? null,
    ]
  );
}
