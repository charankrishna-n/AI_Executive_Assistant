import * as repo from './reminders.repository';
import type { Reminder, CreateReminderPayload, UpdateReminderPayload } from './reminders.types';

export async function createReminder(userId: string, payload: CreateReminderPayload): Promise<Reminder> {
  if (!payload.title?.trim()) throw Object.assign(new Error('title is required'), { status: 400 });
  if (!payload.remind_at)     throw Object.assign(new Error('remind_at is required'), { status: 400 });
  return repo.createReminder(userId, { ...payload, title: payload.title.trim() });
}

export async function listReminders(userId: string): Promise<Reminder[]> {
  return repo.getRemindersByUser(userId);
}

export async function getReminder(userId: string, id: string): Promise<Reminder> {
  const r = await repo.getReminderById(id, userId);
  if (!r) throw Object.assign(new Error('Reminder not found'), { status: 404 });
  return r;
}

export async function updateReminder(userId: string, id: string, payload: UpdateReminderPayload): Promise<Reminder> {
  const r = await repo.updateReminder(id, userId, payload);
  if (!r) throw Object.assign(new Error('Reminder not found'), { status: 404 });
  return r;
}

export async function snoozeReminder(userId: string, id: string, minutes: number): Promise<Reminder> {
  if (!minutes || minutes < 1) throw Object.assign(new Error('minutes must be >= 1'), { status: 400 });
  const snoozedUntil = new Date(Date.now() + minutes * 60_000).toISOString();
  const r = await repo.snoozeReminder(id, userId, snoozedUntil);
  if (!r) throw Object.assign(new Error('Reminder not found'), { status: 404 });
  return r;
}

export async function dismissReminder(userId: string, id: string): Promise<Reminder> {
  const r = await repo.dismissReminder(id, userId);
  if (!r) throw Object.assign(new Error('Reminder not found'), { status: 404 });
  return r;
}

export async function completeReminder(userId: string, id: string): Promise<Reminder> {
  const r = await repo.completeReminder(id, userId);
  if (!r) throw Object.assign(new Error('Reminder not found'), { status: 404 });
  return r;
}

export async function deleteReminder(userId: string, id: string): Promise<void> {
  const deleted = await repo.deleteReminder(id, userId);
  if (!deleted) throw Object.assign(new Error('Reminder not found'), { status: 404 });
}
