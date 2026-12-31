import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { Document } from './documents.types';

function getToken(): string | null {
  return localStorage.getItem('auth_token');
}

export function useDocuments() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ success: boolean; data: Document[] }>('/documents');
      setDocuments(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { documents, loading, error, refresh };
}

export async function uploadDocument(
  file: File,
  onProgress?: (pct: number) => void
): Promise<Document> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v1/documents');

    const token = getToken();
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try { resolve(JSON.parse(xhr.responseText).data); }
        catch { reject(new Error('Invalid response')); }
      } else {
        try { reject(new Error(JSON.parse(xhr.responseText)?.error?.message ?? `Upload failed: ${xhr.status}`)); }
        catch { reject(new Error(`Upload failed: ${xhr.status}`)); }
      }
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.send(formData);
  });
}

export async function deleteDocument(id: string): Promise<void> {
  await api.delete(`/documents/${id}`);
}

export async function renameDocument(id: string, title: string): Promise<void> {
  await api.patch(`/documents/${id}/rename`, { title });
}

export async function retryProcessing(id: string): Promise<void> {
  await api.post(`/documents/${id}/retry`);
}

export async function getDownloadUrl(id: string): Promise<string> {
  const res = await api.get<{ success: boolean; data: { url: string } }>(`/documents/${id}/download`);
  return res.data.url;
}

export async function indexForRag(id: string): Promise<void> {
  await api.post(`/documents/${id}/index`);
}
