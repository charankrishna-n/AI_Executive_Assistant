import pool from '../../config/database';

export interface Notification {
  id: string;
  user_id: string;
  reminder_id: string;
  title: string;
  body: string | null;
  scheduled_for: Date;
  delivered_at: Date | null;
  read_at: Date | null;
  status: 'pending' | 'delivered' | 'failed';
  created_at: Date;
}

export async function getUnreadNotifications(userId: string): Promise<Notification[]> {
  const res = await pool.query(
    `SELECT * FROM notifications
     WHERE user_id = $1 AND read_at IS NULL AND status IN ('delivered', 'pending')
     ORDER BY scheduled_for DESC
     LIMIT 50`,
    [userId]
  );
  return res.rows;
}

export async function markNotificationRead(id: string, userId: string): Promise<void> {
  await pool.query(
    `UPDATE notifications SET read_at = NOW() WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await pool.query(
    `UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL`,
    [userId]
  );
}
