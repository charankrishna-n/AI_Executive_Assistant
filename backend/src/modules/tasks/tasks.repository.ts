import pool from '../../config/database';
import type { Task, CreateTaskPayload, UpdateTaskPayload, TaskFilters, TaskStats } from './tasks.types';

const PRIORITY_ORDER = `CASE priority WHEN 'urgent' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`;

export async function createTask(userId: string, payload: CreateTaskPayload): Promise<Task> {
  const res = await pool.query(
    `INSERT INTO tasks (user_id, title, description, priority, due_at, tags)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [userId, payload.title, payload.description ?? null, payload.priority ?? 'medium',
     payload.due_at ?? null, payload.tags ?? []]
  );
  return res.rows[0];
}

export async function getTasksByUser(userId: string, filters: TaskFilters = {}): Promise<Task[]> {
  const conditions: string[] = ['user_id = $1'];
  const params: unknown[] = [userId];
  let idx = 2;

  if (filters.status) {
    conditions.push(`status = $${idx++}`);
    params.push(filters.status);
  }
  if (filters.priority) {
    conditions.push(`priority = $${idx++}`);
    params.push(filters.priority);
  }
  if (filters.search) {
    conditions.push(`(title ILIKE $${idx} OR description ILIKE $${idx})`);
    params.push(`%${filters.search}%`);
    idx++;
  }
  if (filters.due === 'overdue') {
    conditions.push(`due_at < NOW() AND status != 'completed'`);
  } else if (filters.due === 'today') {
    conditions.push(`due_at::date = CURRENT_DATE`);
  } else if (filters.due === 'upcoming') {
    conditions.push(`due_at >= NOW()`);
  }

  const where = conditions.join(' AND ');

  let orderBy: string;
  const dir = filters.order === 'asc' ? 'ASC' : 'DESC';
  if (filters.sort === 'due_at') {
    orderBy = `due_at ${dir} NULLS LAST`;
  } else if (filters.sort === 'priority') {
    orderBy = `${PRIORITY_ORDER} ${dir}`;
  } else {
    orderBy = `created_at ${dir}`;
  }

  const res = await pool.query(
    `SELECT * FROM tasks WHERE ${where} ORDER BY ${orderBy}`,
    params
  );
  return res.rows;
}

export async function getTaskById(id: string, userId: string): Promise<Task | null> {
  const res = await pool.query(
    `SELECT * FROM tasks WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return res.rows[0] ?? null;
}

export async function updateTask(id: string, userId: string, payload: UpdateTaskPayload): Promise<Task | null> {
  const sets: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (payload.title !== undefined)       { sets.push(`title = $${idx++}`);       params.push(payload.title); }
  if (payload.description !== undefined) { sets.push(`description = $${idx++}`); params.push(payload.description); }
  if (payload.status !== undefined)      { sets.push(`status = $${idx++}`);      params.push(payload.status); }
  if (payload.priority !== undefined)    { sets.push(`priority = $${idx++}`);    params.push(payload.priority); }
  if (payload.due_at !== undefined)      { sets.push(`due_at = $${idx++}`);      params.push(payload.due_at); }
  if (payload.tags !== undefined)        { sets.push(`tags = $${idx++}`);        params.push(payload.tags); }

  if (sets.length === 0) return getTaskById(id, userId);

  sets.push(`updated_at = NOW()`);
  params.push(id, userId);

  const res = await pool.query(
    `UPDATE tasks SET ${sets.join(', ')} WHERE id = $${idx} AND user_id = $${idx + 1} RETURNING *`,
    params
  );
  return res.rows[0] ?? null;
}

export async function deleteTask(id: string, userId: string): Promise<boolean> {
  const res = await pool.query(
    `DELETE FROM tasks WHERE id = $1 AND user_id = $2`,
    [id, userId]
  );
  return (res.rowCount ?? 0) > 0;
}

export async function getTaskStats(userId: string): Promise<TaskStats> {
  const res = await pool.query(
    `SELECT
       COUNT(*)                                                        AS total,
       COUNT(*) FILTER (WHERE status = 'pending')                     AS pending,
       COUNT(*) FILTER (WHERE status = 'in_progress')                 AS in_progress,
       COUNT(*) FILTER (WHERE status = 'completed')                   AS completed,
       COUNT(*) FILTER (WHERE due_at < NOW() AND status != 'completed') AS overdue
     FROM tasks WHERE user_id = $1`,
    [userId]
  );
  const r = res.rows[0];
  const total = Number(r.total);
  const completed = Number(r.completed);
  return {
    total,
    pending: Number(r.pending),
    in_progress: Number(r.in_progress),
    completed,
    overdue: Number(r.overdue),
    completion_pct: total > 0 ? Math.round((completed / total) * 100) : 0,
  };
}
