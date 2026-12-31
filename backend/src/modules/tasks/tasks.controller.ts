import { Request, Response, NextFunction } from 'express';
import * as service from './tasks.service';
import type { TaskFilters } from './tasks.types';

export async function createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const task = await service.createTask(userId, req.body);
    res.status(201).json({ success: true, data: task });
  } catch (err) { next(err); }
}

export async function listTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { status, priority, search, due, sort, order } = req.query as Record<string, string>;
    const filters: TaskFilters = { status: status as any, priority: priority as any, search, due: due as any, sort: sort as any, order: order as any };
    const tasks = await service.listTasks(userId, filters);
    res.json({ success: true, data: tasks });
  } catch (err) { next(err); }
}

export async function getTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const task = await service.getTask(userId, req.params.id);
    res.json({ success: true, data: task });
  } catch (err) { next(err); }
}

export async function updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const task = await service.updateTask(userId, req.params.id, req.body);
    res.json({ success: true, data: task });
  } catch (err) { next(err); }
}

export async function deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.deleteTask(userId, req.params.id);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function getStats(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const stats = await service.getStats(userId);
    res.json({ success: true, data: stats });
  } catch (err) { next(err); }
}
