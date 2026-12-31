import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { CalendarEvent, EventListResponse, CreateEventPayload } from './calendar.types';

export type { CalendarEvent, EventListResponse };

export interface ConnectionStatus {
  connected: boolean;
  emailAddress?: string;
  status?: string;
}

export function useCalendarStatus() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: ConnectionStatus }>('/oauth/google/calendar/status');
      setStatus(res.data);
    } catch {
      setStatus({ connected: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { status, loading, refresh };
}

export function useCalendarEvents(timeMin: string, timeMax: string, enabled = true) {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [timeZone, setTimeZone] = useState('UTC');

  const refetch = useCallback(async () => {
    if (!enabled || !timeMin || !timeMax) return;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ timeMin, timeMax, limit: '100' });
      const res = await api.get<{ success: boolean; data: EventListResponse }>(`/oauth/google/calendar/events?${params}`);
      setEvents(res.data.events);
      setTimeZone(res.data.timeZone);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [timeMin, timeMax, enabled]);

  useEffect(() => { refetch(); }, [refetch]);
  return { events, loading, error, timeZone, refetch };
}

export async function createEvent(payload: CreateEventPayload): Promise<CalendarEvent> {
  const res = await api.post<{ success: boolean; data: CalendarEvent }>('/oauth/google/calendar/events', payload);
  return res.data;
}

export async function updateEvent(eventId: string, payload: Partial<CreateEventPayload>): Promise<CalendarEvent> {
  const res = await api.patch<{ success: boolean; data: CalendarEvent }>(`/oauth/google/calendar/events/${eventId}`, payload);
  return res.data;
}

export async function deleteEvent(eventId: string): Promise<void> {
  await api.delete(`/oauth/google/calendar/events/${eventId}`);
}
