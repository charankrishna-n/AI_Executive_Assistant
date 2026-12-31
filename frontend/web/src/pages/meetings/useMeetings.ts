import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { Meeting, MeetingDetail, MeetingActionItem } from './meetings.types';

function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

export function useMeetings() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: Meeting[] }>('/meetings');
      setMeetings(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { meetings, loading, error, refresh };
}

export function useMeetingDetail(id: string | null) {
  const [meeting, setMeeting] = useState<MeetingDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: MeetingDetail }>(`/meetings/${id}`);
      setMeeting(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { refresh(); }, [refresh]);
  return { meeting, loading, error, refresh };
}

export async function createMeeting(title: string, description?: string): Promise<Meeting> {
  const res = await api.post<{ success: boolean; data: Meeting }>('/meetings', { title, description });
  return res.data;
}

export async function deleteMeeting(id: string): Promise<void> {
  await api.delete(`/meetings/${id}`);
}

export async function renameMeeting(id: string, title: string): Promise<void> {
  await api.patch(`/meetings/${id}/rename`, { title });
}

export async function retryProcessing(id: string): Promise<void> {
  await api.post(`/meetings/${id}/retry`);
}

export async function updateActionItem(
  meetingId: string,
  itemId: string,
  payload: Partial<Pick<MeetingActionItem, 'status' | 'priority' | 'task_title' | 'assigned_to' | 'deadline'>>
): Promise<void> {
  await api.patch(`/meetings/${meetingId}/action-items/${itemId}`, payload);
}

export async function deleteActionItem(meetingId: string, itemId: string): Promise<void> {
  await api.delete(`/meetings/${meetingId}/action-items/${itemId}`);
}

export async function renameSpeaker(meetingId: string, oldLabel: string, newLabel: string): Promise<void> {
  await api.patch(`/meetings/${meetingId}/speakers`, { old_label: oldLabel, new_label: newLabel });
}

// Multipart upload — can't use api.post since we need FormData (no Content-Type: application/json)
export async function uploadAudio(
  meetingId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('audio', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/v1/meetings/${meetingId}/audio`);

    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else {
        try { reject(new Error(JSON.parse(xhr.responseText)?.error?.message ?? `Upload failed: ${xhr.status}`)); }
        catch { reject(new Error(`Upload failed: ${xhr.status}`)); }
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
}
