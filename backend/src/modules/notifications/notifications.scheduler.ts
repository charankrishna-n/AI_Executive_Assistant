import pool from '../../config/database';
import { getDueReminders, advanceRecurringReminder } from '../reminders/reminders.repository';
import { sendBrowserPush, getPreferences, recordDelivery } from './notifications.push';
import { sendReminderEmail } from './notifications.email';

const POLL_INTERVAL_MS = 60_000;

async function isInQuietHours(userId: string): Promise<boolean> {
  const prefs = await getPreferences(userId);
  if (!prefs.quiet_hours_start || !prefs.quiet_hours_end) return false;

  const now = new Date();
  // Compare current time in user's timezone against quiet window
  const nowTime = now.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', timeZone: prefs.timezone,
  });
  const start = prefs.quiet_hours_start.slice(0, 5);
  const end   = prefs.quiet_hours_end.slice(0, 5);

  // Handle overnight windows (e.g. 22:00 – 07:00)
  if (start <= end) return nowTime >= start && nowTime < end;
  return nowTime >= start || nowTime < end;
}

async function deliverAllChannels(
  notificationId: string,
  userId: string,
  title: string,
  note: string | null,
  scheduledFor: Date
): Promise<void> {
  // getPreferences / recordDelivery require migration 007 — skip gracefully if not run yet
  let prefs: Awaited<ReturnType<typeof getPreferences>>;
  try {
    prefs = await getPreferences(userId);
  } catch {
    console.warn('[Scheduler] notification_preferences table missing — run migration 007');
    return;
  }

  const quiet = await isInQuietHours(userId);

  const record = async (...args: Parameters<typeof recordDelivery>) => {
    try { await recordDelivery(...args); } catch { /* migration 007 not run */ }
  };

  // ── In-app ────────────────────────────────────────────────────────────────
  await record(notificationId, 'inapp', prefs.inapp_enabled ? 'delivered' : 'skipped');

  // ── Browser push ──────────────────────────────────────────────────────────
  if (prefs.browser_enabled && !quiet) {
    const result = await sendBrowserPush(userId, { title, body: note ?? undefined, url: '/reminders' });
    await record(notificationId, 'browser',
      result.delivered > 0 ? 'delivered' : result.failed > 0 ? 'failed' : 'skipped');
  } else {
    await record(notificationId, 'browser', 'skipped');
  }

  // ── Email ─────────────────────────────────────────────────────────────────
  if (prefs.email_enabled && !quiet) {
    const result = await sendReminderEmail({ userId, title, note, scheduledFor });
    await record(notificationId, 'email', result.ok ? 'delivered' : 'failed', result.error);
  } else {
    await record(notificationId, 'email', 'skipped');
  }

  // ── Mobile (deferred) ─────────────────────────────────────────────────────
  await record(notificationId, 'mobile', 'skipped');
}

async function insertNotification(
  reminderId: string,
  userId: string,
  title: string,
  scheduledFor: Date
): Promise<string | null> {
  try {
    const res = await pool.query(
      `INSERT INTO notifications (user_id, reminder_id, title, scheduled_for, delivered_at, status)
       VALUES ($1, $2, $3, $4, NOW(), 'delivered')
       ON CONFLICT (reminder_id, scheduled_for) DO NOTHING
       RETURNING id`,
      [userId, reminderId, title, scheduledFor.toISOString()]
    );
    return res.rows[0]?.id ?? null; // null = duplicate, already processed
  } catch (err: any) {
    console.error(`[Scheduler] Failed to insert notification for reminder ${reminderId}:`, err.message);
    // Record failed insert
    await pool.query(
      `INSERT INTO notifications (user_id, reminder_id, title, scheduled_for, status)
       VALUES ($1, $2, $3, $4, 'failed')
       ON CONFLICT (reminder_id, scheduled_for) DO NOTHING`,
      [userId, reminderId, title, scheduledFor.toISOString()]
    ).catch(() => {});
    return null;
  }
}

async function tick(): Promise<void> {
  try {
    const due = await getDueReminders();
    if (due.length === 0) return;

    console.log(`[Scheduler] Processing ${due.length} due reminder(s)`);

    for (const reminder of due) {
      const scheduledFor = (
        reminder.status === 'snoozed' && reminder.snoozed_until
          ? reminder.snoozed_until
          : reminder.remind_at
      ) as Date;

      // Insert notification row — ON CONFLICT DO NOTHING prevents duplicates
      const notificationId = await insertNotification(
        reminder.id, reminder.user_id, reminder.title, scheduledFor
      );

      if (notificationId) {
        // Deliver to all channels — each channel failure is independent
        await deliverAllChannels(
          notificationId,
          reminder.user_id,
          reminder.title,
          reminder.note ?? null,
          scheduledFor
        ).catch(err =>
          console.error(`[Scheduler] Channel delivery error for ${reminder.id}:`, err.message)
        );
      }

      // Advance or complete the reminder
      if (reminder.recurrence !== 'none') {
        const endAt = reminder.recurrence_end_at
          ? new Date(reminder.recurrence_end_at as Date)
          : null;
        if (!endAt || endAt > new Date()) {
          await advanceRecurringReminder(reminder.id);
        } else {
          await pool.query(
            `UPDATE reminders SET status = 'completed', updated_at = NOW() WHERE id = $1`,
            [reminder.id]
          );
        }
      } else {
        await pool.query(
          `UPDATE reminders SET status = 'completed', updated_at = NOW() WHERE id = $1`,
          [reminder.id]
        );
      }
    }
  } catch (err: any) {
    console.error('[Scheduler] Tick error:', err.message);
  }
}

let intervalHandle: ReturnType<typeof setInterval> | null = null;
let ticking = false;

async function safeTick(): Promise<void> {
  if (ticking) return;
  ticking = true;
  try { await tick(); } finally { ticking = false; }
}

export function startScheduler(): void {
  if (intervalHandle) return;
  console.log('[Scheduler] Multi-channel reminder scheduler started (60s interval)');
  safeTick();
  intervalHandle = setInterval(safeTick, POLL_INTERVAL_MS);
}

export function stopScheduler(): void {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
}
