import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { Conversation, Message } from './assistant.types';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: Conversation[] }>('/chat/conversations');
      setConversations(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { conversations, loading, error, refresh };
}

export function useMessages(conversationId: string | null) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!conversationId) { setMessages([]); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: Message[] }>(`/chat/conversations/${conversationId}/messages`);
      setMessages(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [conversationId]);

  useEffect(() => { refresh(); }, [refresh]);
  return { messages, setMessages, loading, error, refresh };
}

export async function createConversation(firstMessage?: string): Promise<Conversation> {
  const res = await api.post<{ success: boolean; data: Conversation }>('/chat/conversations', { first_message: firstMessage });
  return res.data;
}

export async function deleteConversation(id: string): Promise<void> {
  await api.delete(`/chat/conversations/${id}`);
}

export async function sendMessageStream(
  conversationId: string,
  message: string,
  onToken: (token: string) => void,
  onSources: (sources: any[]) => void,
  onDone: (msg: Message) => void,
  onError: (err: string) => void
): Promise<void> {
  const token = localStorage.getItem('auth_token');
  const res = await fetch(`/api/v1/chat/conversations/${conversationId}/messages/stream`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ message }),
  });

  if (!res.ok || !res.body) {
    onError(`Request failed: ${res.status}`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      try {
        const event = JSON.parse(line.slice(6));
        if (event.type === 'token') onToken(event.token);
        else if (event.type === 'sources') onSources(event.sources);
        else if (event.type === 'done') onDone(event.message);
        else if (event.type === 'error') onError(event.message);
      } catch { }
    }
  }
}
