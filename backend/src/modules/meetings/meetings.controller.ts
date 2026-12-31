import { Request, Response, NextFunction } from 'express';
import * as service from './meetings.service';

export async function createMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { title, description, meeting_date } = req.body;
    if (!title) { res.status(400).json({ error: { message: 'title is required' } }); return; }
    const meeting = await service.createMeeting(userId, { title, description, meeting_date });
    res.status(201).json({ success: true, data: meeting });
  } catch (err) { next(err); }
}

export async function listMeetings(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const meetings = await service.listMeetings(userId);
    res.json({ success: true, data: meetings });
  } catch (err) { next(err); }
}

export async function getMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const meeting = await service.getMeeting(userId, req.params.id);
    res.json({ success: true, data: meeting });
  } catch (err) { next(err); }
}

export async function deleteMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.deleteMeeting(userId, req.params.id);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function renameMeeting(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { title } = req.body;
    if (!title) { res.status(400).json({ error: { message: 'title is required' } }); return; }
    await service.renameMeeting(userId, req.params.id, title);
    res.json({ success: true });
  } catch (err) { next(err); }
}

export async function uploadAudio(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) { res.status(400).json({ error: { message: 'Audio file is required' } }); return; }

    const allowed = ['audio/wav', 'audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/m4a', 'audio/webm', 'audio/ogg', 'video/webm', 'video/mp4'];
    if (!allowed.includes(file.mimetype)) {
      res.status(400).json({ error: { message: `Unsupported format: ${file.mimetype}` } }); return;
    }

    await service.uploadAudioAndProcess(userId, req.params.id, file.buffer, file.mimetype, file.originalname);
    res.json({ success: true, data: { message: 'Audio uploaded — processing started' } });
  } catch (err) { next(err); }
}

export async function getAudioUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const url = await service.getAudioUrl(userId, req.params.id);
    res.json({ success: true, data: { url } });
  } catch (err) { next(err); }
}

export async function retryProcessing(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.retryProcessing(userId, req.params.id);
    res.json({ success: true, data: { message: 'Retry started' } });
  } catch (err) { next(err); }
}

export async function updateActionItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const item = await service.updateActionItem(userId, req.params.itemId, req.body);
    res.json({ success: true, data: item });
  } catch (err) { next(err); }
}

export async function deleteActionItem(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.deleteActionItem(userId, req.params.itemId);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function renameSpeaker(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { old_label, new_label } = req.body;
    if (!old_label || !new_label) {
      res.status(400).json({ error: { message: 'old_label and new_label are required' } }); return;
    }
    await service.renameSpeaker(userId, req.params.id, old_label, new_label);
    res.json({ success: true });
  } catch (err) { next(err); }
}
