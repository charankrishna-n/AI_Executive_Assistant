import * as repo from './tasks.repository';
import type { Task, CreateTaskPayload, UpdateTaskPayload, TaskFilters, TaskStats } from './tasks.types';

export async function createTask(userId: string, payload: CreateTaskPayload): Promise<Task> {
  if (!payload.title?.trim()) throw Object.assign(new Error('title is required'), { status: 400 });
  return repo.createTask(userId, { ...payload, title: payload.title.trim() });
}

export async function listTasks(userId: string, filters: TaskFilters): Promise<Task[]> {
  return repo.getTasksByUser(userId, filters);
}

export async function getTask(userId: string, id: string): Promise<Task> {
  const task = await repo.getTaskById(id, userId);
  if (!task) throw Object.assign(new Error('Task not found'), { status: 404 });
  return task;
}

export async function updateTask(userId: string, id: string, payload: UpdateTaskPayload): Promise<Task> {
  const task = await repo.updateTask(id, userId, payload);
  if (!task) throw Object.assign(new Error('Task not found'), { status: 404 });
  return task;
}

export async function deleteTask(userId: string, id: string): Promise<void> {
  const deleted = await repo.deleteTask(id, userId);
  if (!deleted) throw Object.assign(new Error('Task not found'), { status: 404 });
}

export async function getStats(userId: string): Promise<TaskStats> {
  return repo.getTaskStats(userId);
}
