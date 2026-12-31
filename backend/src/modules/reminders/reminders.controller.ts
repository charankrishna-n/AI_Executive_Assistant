import { Request, Response, NextFunction } from 'express';
import * as service from './reminders.service';

export async function createReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminder = await service.createReminder(userId, req.body);
    res.status(201).json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function listReminders(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminders = await service.listReminders(userId);
    res.json({ success: true, data: reminders });
  } catch (err) { next(err); }
}

export async function getReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminder = await service.getReminder(userId, req.params.id);
    res.json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function updateReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminder = await service.updateReminder(userId, req.params.id, req.body);
    res.json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function snoozeReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const minutes = Number(req.body.minutes) || 15;
    const reminder = await service.snoozeReminder(userId, req.params.id, minutes);
    res.json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function dismissReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminder = await service.dismissReminder(userId, req.params.id);
    res.json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function completeReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const reminder = await service.completeReminder(userId, req.params.id);
    res.json({ success: true, data: reminder });
  } catch (err) { next(err); }
}

export async function deleteReminder(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.deleteReminder(userId, req.params.id);
    res.status(204).send();
  } catch (err) { next(err); }
}
