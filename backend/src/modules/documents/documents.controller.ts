import { Request, Response, NextFunction } from 'express';
import * as service from './documents.service';

export async function uploadDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const file = (req as any).file as Express.Multer.File | undefined;
    if (!file) { res.status(400).json({ error: { message: 'File is required' } }); return; }

    const title = (req.body.title as string | undefined)?.trim() || file.originalname;
    const doc = await service.uploadDocument(userId, file.buffer, file.mimetype, file.originalname, title);
    res.status(201).json({ success: true, data: doc });
  } catch (err) { next(err); }
}

export async function listDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const docs = await service.listDocuments(userId);
    res.json({ success: true, data: docs });
  } catch (err) { next(err); }
}

export async function getDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const doc = await service.getDocument(userId, req.params.id);
    res.json({ success: true, data: doc });
  } catch (err) { next(err); }
}

export async function deleteDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.deleteDocument(userId, req.params.id);
    res.status(204).send();
  } catch (err) { next(err); }
}

export async function renameDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { title } = req.body;
    if (!title?.trim()) { res.status(400).json({ error: { message: 'title is required' } }); return; }
    await service.renameDocument(userId, req.params.id, title.trim());
    res.json({ success: true });
  } catch (err) { next(err); }
}

export async function getDownloadUrl(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const url = await service.getDownloadUrl(userId, req.params.id);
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

export async function indexForRag(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await service.indexForRag(userId, req.params.id);
    res.json({ success: true, data: { message: 'Indexing started' } });
  } catch (err) { next(err); }
}
