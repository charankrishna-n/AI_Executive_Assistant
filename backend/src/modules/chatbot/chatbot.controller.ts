import { Response } from 'express';
import type { AuthRequest } from '../../middleware/auth';
import * as service from './chatbot.service';

export async function listConversations(req: AuthRequest, res: Response) {
  const data = await service.listConversations(req.userId);
  res.json({ success: true, data });
}

export async function createConversation(req: AuthRequest, res: Response) {
  const data = await service.createConversation(req.userId, req.body?.first_message);
  res.status(201).json({ success: true, data });
}

export async function deleteConversation(req: AuthRequest, res: Response) {
  await service.deleteConversation(req.userId, req.params.id);
  res.status(204).send();
}

export async function getMessages(req: AuthRequest, res: Response) {
  const data = await service.getMessages(req.userId, req.params.id);
  res.json({ success: true, data });
}

export async function sendMessage(req: AuthRequest, res: Response) {
  const { message } = req.body ?? {};
  if (!message?.trim()) {
    res.status(400).json({ error: { message: 'message is required' } });
    return;
  }
  const data = await service.sendMessage(req.userId, req.params.id, message.trim());
  res.json({ success: true, data });
}

export async function sendMessageStream(req: AuthRequest, res: Response) {
  const { message } = req.body ?? {};
  if (!message?.trim()) {
    res.status(400).json({ error: { message: 'message is required' } });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  try {
    await service.sendMessageStream(req.userId, req.params.id, message.trim(), chunk => {
      res.write(chunk);
    });
  } catch (err: any) {
    res.write(`data: ${JSON.stringify({ type: 'error', message: err.message })}\n\n`);
  } finally {
    res.end();
  }
}

export async function indexDocument(req: AuthRequest, res: Response) {
  const { document_id, extracted_text } = req.body ?? {};
  if (!document_id || !extracted_text) {
    res.status(400).json({ error: { message: 'document_id and extracted_text are required' } });
    return;
  }
  await service.indexDocumentForRag(document_id, req.userId, extracted_text);
  res.json({ success: true, message: 'Document indexed' });
}
