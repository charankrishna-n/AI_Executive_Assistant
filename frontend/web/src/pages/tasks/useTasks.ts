import { useState, useEffect, useCallback } from 'react';
import { api } from '../../lib/api';
import type { Task, TaskStats, TaskFilters } from './tasks.types';

export function useTasks(filters: TaskFilters = {}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filters.status)   params.set('status',   filters.status);
      if (filters.priority) params.set('priority', filters.priority);
      if (filters.search)   params.set('search',   filters.search);
      if (filters.due)      params.set('due',      filters.due);
      if (filters.sort)     params.set('sort',     filters.sort);
      if (filters.order)    params.set('order',    filters.order);
      const qs = params.toString();
      const res = await api.get<{ success: boolean; data: Task[] }>(`/tasks${qs ? `?${qs}` : ''}`);
      setTasks(res.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters.status, filters.priority, filters.search, filters.due, filters.sort, filters.order]);

  useEffect(() => { refresh(); }, [refresh]);
  return { tasks, loading, error, refresh };
}

export function useTaskStats() {
  const [stats, setStats] = useState<TaskStats | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await api.get<{ success: boolean; data: TaskStats }>('/tasks/stats');
      setStats(res.data);
    } catch { /* silent */ }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);
  return { stats, refresh };
}

export async function createTask(payload: {
  title: string; description?: string; priority?: string; due_at?: string | null; tags?: string[];
}): Promise<Task> {
  const res = await api.post<{ success: boolean; data: Task }>('/tasks', payload);
  return res.data;
}

export async function updateTask(id: string, payload: Partial<{
  title: string; description: string | null; status: string; priority: string; due_at: string | null; tags: string[];
}>): Promise<Task> {
  const res = await api.patch<{ success: boolean; data: Task }>(`/tasks/${id}`, payload);
  return res.data;
}

export async function deleteTask(id: string): Promise<void> {
  await api.delete(`/tasks/${id}`);
}
