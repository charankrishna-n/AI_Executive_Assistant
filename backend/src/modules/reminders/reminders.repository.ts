import pool from '../../config/database';
import type { Reminder, CreateReminderPayload, UpdateReminderPayload } from './reminders.types';

export async function createReminder(userId: string, payload: CreateReminderPayload): Promise<Reminder> {
  const res = await pool.query(
    `INSERT INTO reminders (user_id, title, note, remind_at, recurrence, recurrence_end_at, task_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [userId, payload.title, payload.note ?? null, payload.remind_at,
     payload.recurrence ?? 'none', payload.recurrence_end_at ?? null, payload.task_id ?? null]
  );
  return res.rows[0];
}

export async function getRemindersByUser(userId: string): Promise<Reminder[]> {
  const res = await pool.query(
    `SELECT * FROM reminders WHERE user_id = $1 ORDER BY remind_at ASC`,
    [userId]
  );
  return res.rows;
}

export async function getReminderById(id: string, userId: string): Promise<Reminder | null> {
  const res = await pool.query(
    `SELECT * FROM reminders WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function updateReminder(id: string, userId: string, payload: UpdateReminderPayload): Promise<Reminder | null> {
  const sets: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (payload.title !== undefined)            { sets.push(`title = $${idx++}`);            params.push(payload.title); }
  if (payload.note !== undefined)             { sets.push(`note = $${idx++}`);             params.push(payload.note); }
  if (payload.remind_at !== undefined)        { sets.push(`remind_at = $${idx++}`);        params.push(payload.remind_at); }
  if (payload.recurrence !== undefined)       { sets.push(`recurrence = $${idx++}`);       params.push(payload.recurrence); }
  if (payload.recurrence_end_at !== undefined){ sets.push(`recurrence_end_at = $${idx++}`);params.push(payload.recurrence_end_at); }
  if (payload.status !== undefined)           { sets.push(`status = $${idx++}`);           params.push(payload.status); }
  if (payload.task_id !== undefined)          { sets.push(`task_id = $${idx++}`);          params.push(payload.task_id); }

  if (sets.length === 0) return getReminderById(id, userId);

  sets.push(`updated_at = NOW()`);
  params.push(id, userId);

  const res = await pool.query(
    `UPDATE reminders SET ${sets.join(', ')} WHERE id = $${idx} AND user_id = $${idx + 1} RETURNING *`,
    params
  );
  return res.rows[0] ?? null;
}

export async function snoozeReminder(id: string, userId: string, snoozedUntil: string): Promise<Reminder | null> {
  const res = await pool.query(
    `UPDATE reminders SET status = 'snoozed', snoozed_until = $1, updated_at = NOW()
     WHERE id = $2 AND user_id = $3 RETURNING *`,
    [snoozedUntil, id, userId]
  );
  return res.rows[0] ?? null;
}

export async function dismissReminder(id: string, userId: string): Promise<Reminder | null> {
  const res = await pool.query(
    `UPDATE reminders SET status = 'dismissed', updated_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING *`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function completeReminder(id: string, userId: string): Promise<Reminder | null> {
  const res = await pool.query(
    `UPDATE reminders SET status = 'completed', updated_at = NOW()
     WHERE id = $1 AND user_id = $2 RETURNING *`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function deleteReminder(id: string, userId: string): Promise<boolean> {
  const res = await pool.query(
    `DELETE FROM reminders WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return (res.rowCount ?? 0) > 0;
}

/** Used by the scheduler — returns all pending/snoozed reminders due now */
export async function getDueReminders(): Promise<Reminder[]> {
  const res = await pool.query(
    `SELECT * FROM reminders
     WHERE status IN ('pending', 'snoozed')
       AND (
         (status = 'pending'  AND remind_at <= NOW()) OR
         (status = 'snoozed'  AND snoozed_until <= NOW())
       )`
  );
  return res.rows;
}

/** Advance a recurring reminder to its next occurrence */
export async function advanceRecurringReminder(id: string): Promise<void> {
  await pool.query(
    `UPDATE reminders SET
       remind_at = CASE recurrence
         WHEN 'daily'   THEN remind_at + INTERVAL '1 day'
         WHEN 'weekly'  THEN remind_at + INTERVAL '7 days'
         WHEN 'monthly' THEN remind_at + INTERVAL '1 month'
       END,
       status = 'pending',
       snoozed_until = NULL,
       updated_at = NOW()
     WHERE id = $1 AND recurrence != 'none'`,
    [id]
  );
}
