import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';

export interface EmailListItem {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
  isUnread: boolean;
}

export interface EmailMessage extends EmailListItem {
  to: string[];
  body: string;
  bodyHtml: string | null;
  labels: string[];
}

export interface ConnectionStatus {
  connected: boolean;
  emailAddress?: string;
  status?: string;
}

export function useEmailStatus() {
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: ConnectionStatus }>('/oauth/google/email/status');
      setStatus(res.data);
    } catch (e: any) {
      setError(e.message);
      setStatus({ connected: false });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { status, loading, error, refresh };
}

export function useEmailList(query = '') {
  const [messages, setMessages] = useState<EmailListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>();

  const fetch = useCallback(async (q = query, pageToken?: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ limit: '25' });
      if (q) params.set('q', q);
      if (pageToken) params.set('pageToken', pageToken);
      const res = await api.get<{ success: boolean; data: { messages: EmailListItem[]; nextPageToken?: string } }>(
        `/oauth/google/email/messages?${params}`
      );
      setMessages(res.data.messages);
      setNextPageToken(res.data.nextPageToken);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [query]);

  return { messages, loading, error, nextPageToken, refetch: fetch };
}
