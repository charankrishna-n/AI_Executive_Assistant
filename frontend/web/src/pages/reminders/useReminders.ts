import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { Reminder, ReminderRecurrence } from './reminders.types';

export function useReminders() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: Reminder[] }>('/reminders');
      setReminders(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { reminders, loading, error, refresh };
}

export async function createReminder(payload: {
  title: string; note?: string; remind_at: string;
  recurrence?: ReminderRecurrence; recurrence_end_at?: string | null;
}): Promise<Reminder> {
  const res = await api.post<{ success: boolean; data: Reminder }>('/reminders', payload);
  return res.data;
}

export async function updateReminder(id: string, payload: Partial<{
  title: string; note: string | null; remind_at: string;
  recurrence: ReminderRecurrence; recurrence_end_at: string | null;
}>): Promise<Reminder> {
  const res = await api.patch<{ success: boolean; data: Reminder }>(`/reminders/${id}`, payload);
  return res.data;
}

export async function snoozeReminder(id: string, minutes: number): Promise<Reminder> {
  const res = await api.post<{ success: boolean; data: Reminder }>(`/reminders/${id}/snooze`, { minutes });
  return res.data;
}

export async function dismissReminder(id: string): Promise<Reminder> {
  const res = await api.post<{ success: boolean; data: Reminder }>(`/reminders/${id}/dismiss`, {});
  return res.data;
}

export async function completeReminder(id: string): Promise<Reminder> {
  const res = await api.post<{ success: boolean; data: Reminder }>(`/reminders/${id}/complete`, {});
  return res.data;
}

export async function deleteReminder(id: string): Promise<void> {
  await api.delete(`/reminders/${id}`);
}
