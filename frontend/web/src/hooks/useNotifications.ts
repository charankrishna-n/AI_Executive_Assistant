import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../lib/api';

export interface AppNotification {
  id: string;
  user_id: string;
  reminder_id: string;
  title: string;
  body: string | null;
  scheduled_for: string;
  delivered_at: string | null;
  read_at: string | null;
  status: 'pending' | 'delivered' | 'failed';
  created_at: string;
}

const POLL_INTERVAL_MS = 60_000;

export function useNotifications() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetch = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; data: AppNotification[] }>('/notifications');
      setNotifications(res.data);
    } catch {
      // Silent — don't disrupt the UI if polling fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetch();
    intervalRef.current = setInterval(fetch, POLL_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetch]);

  const markRead = useCallback(async (id: string) => {
    try {
      await api.post(`/notifications/${id}/read`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch { /* ignore */ }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await api.post('/notifications/read-all');
      setNotifications([]);
    } catch { /* ignore */ }
  }, []);

  return {
    notifications,
    unreadCount: notifications.length,
    loading,
    markRead,
    markAllRead,
    refresh: fetch,
  };
}
