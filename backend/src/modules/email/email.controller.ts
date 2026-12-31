import { Request, Response, NextFunction } from 'express';
import * as emailService from './email.service';

export async function connectGmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const authUrl = emailService.initiateOAuth(userId);
    res.json({ success: true, data: { authUrl } });
  } catch (err) {
    next(err);
  }
}

export async function oauthCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
  const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
  try {
    const { state, code, error } = req.query as Record<string, string>;

    if (error) {
      res.redirect(`${frontendUrl}/emails?error=access_denied`);
      return;
    }

    if (!state || !code) {
      res.redirect(`${frontendUrl}/emails?error=invalid_request`);
      return;
    }

    await emailService.handleOAuthCallback(state, code);
    res.redirect(`${frontendUrl}/emails?connected=true`);
  } catch (err: any) {
    const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
    res.redirect(`${frontendUrl}/emails?error=${encodeURIComponent(err.message ?? 'oauth_failed')}`);
  }
}

export async function getStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const status = await emailService.getConnectionStatus(userId);
    res.json({ success: true, data: status });
  } catch (err) {
    next(err);
  }
}

export async function disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    await emailService.disconnect(userId);
    res.json({ success: true, data: { message: 'Gmail disconnected' } });
  } catch (err) {
    next(err);
  }
}

export async function listMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { q, limit, pageToken } = req.query as Record<string, string>;
    const result = await emailService.listMessages(userId, q, Number(limit) || 20, pageToken);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { messageId } = req.params;
    const message = await emailService.getMessage(userId, messageId);
    res.json({ success: true, data: message });
  } catch (err) {
    next(err);
  }
}

export async function searchMessages(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { q, limit, pageToken } = req.query as Record<string, string>;
    if (!q) {
      res.status(400).json({ error: { message: 'Query parameter q is required' } });
      return;
    }
    const result = await emailService.listMessages(userId, q, Number(limit) || 20, pageToken);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function sendEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { to, subject, body, cc, bcc } = req.body;
    if (!to || !subject || !body) {
      res.status(400).json({ error: { message: 'to, subject and body are required' } });
      return;
    }
    const messageId = await emailService.sendEmail(userId, { to, subject, body, cc, bcc });
    res.json({ success: true, data: { messageId } });
  } catch (err) {
    next(err);
  }
}

export async function createDraft(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { to, subject, body, cc } = req.body;
    if (!to || !subject || !body) {
      res.status(400).json({ error: { message: 'to, subject and body are required' } });
      return;
    }
    const draftId = await emailService.createDraft(userId, { to, subject, body, cc });
    res.json({ success: true, data: { draftId } });
  } catch (err) {
    next(err);
  }
}

export async function markRead(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { messageId } = req.params;
    const { unread } = req.body;
    if (unread === true) {
      await emailService.markAsUnread(userId, messageId);
    } else {
      await emailService.markAsRead(userId, messageId);
    }
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function archiveMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { messageId } = req.params;
    await emailService.archiveMessage(userId, messageId);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}
