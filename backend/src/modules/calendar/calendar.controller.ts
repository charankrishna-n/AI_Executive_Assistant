import { Request, Response, NextFunction } from 'express';
import * as calendarService from './calendar.service';

export async function connectCalendar(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const authUrl = calendarService.initiateOAuth(userId);
    res.json({ success: true, data: { authUrl } });
  } catch (err) {
    next(err);
  }
}

export async function oauthCallback(req: Request, res: Response): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  try {
    const { state, code, error } = req.query as Record<string, string>;
    if (error) { res.redirect(`${frontendUrl}/calendar?error=access_denied`); return; }
    if (!state || !code) { res.redirect(`${frontendUrl}/calendar?error=invalid_request`); return; }
    await calendarService.handleOAuthCallback(state, code);
    res.redirect(`${frontendUrl}/calendar?connected=true`);
  } catch (err: any) {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    res.redirect(`${frontendUrl}/calendar?error=${encodeURIComponent(err.message ?? 'oauth_failed')}`);
  }
}

export async function getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    res.json({ success: true, data: await calendarService.getConnectionStatus(userId) });
  } catch (err) { next(err); }
}

export async function disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await calendarService.disconnect(userId);
    res.json({ success: true, data: { message: 'Google Calendar disconnected' } });
  } catch (err) { next(err); }
}

export async function listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { timeMin, timeMax, limit, pageToken } = req.query as Record<string, string>;

    if (!timeMin || !timeMax) {
      res.status(400).json({ error: { message: 'timeMin and timeMax are required' } });
      return;
    }

    const result = await calendarService.listEvents(userId, timeMin, timeMax, Number(limit) || 50, pageToken);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

export async function getEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const event = await calendarService.getEvent(userId, req.params.eventId);
    res.json({ success: true, data: event });
  } catch (err) { next(err); }
}

export async function createEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { title, start, end } = req.body;
    if (!title || !start || !end) {
      res.status(400).json({ error: { message: 'title, start and end are required' } });
      return;
    }
    const event = await calendarService.createEvent(userId, req.body);
    res.status(201).json({ success: true, data: event });
  } catch (err) { next(err); }
}

export async function updateEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const event = await calendarService.updateEvent(userId, req.params.eventId, req.body);
    res.json({ success: true, data: event });
  } catch (err) { next(err); }
}

export async function deleteEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await calendarService.deleteEvent(userId, req.params.eventId);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function getAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { timeMin, timeMax, slotDuration } = req.query as Record<string, string>;
    if (!timeMin || !timeMax) {
      res.status(400).json({ error: { message: 'timeMin and timeMax are required' } });
      return;
    }
    const result = await calendarService.getAvailability(userId, timeMin, timeMax, Number(slotDuration) || 30);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}
