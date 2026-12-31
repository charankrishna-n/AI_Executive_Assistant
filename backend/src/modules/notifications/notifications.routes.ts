import { Router, Request, Response, NextFunction } from 'express';
import { requireAuth } from '../../middleware/auth';
import {
  getUnreadNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from './notifications.repository';
import {
  saveSubscription,
  deleteSubscription,
  getPreferences,
  upsertPreferences,
} from './notifications.push';

const router = Router();

// ── In-app notifications ──────────────────────────────────────────────────────

router.get('/', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    const notifications = await getUnreadNotifications(userId);
    res.json({ success: true, data: notifications });
  } catch (err) { next(err); }
});

router.post('/read-all', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    await markAllNotificationsRead(userId);
    res.json({ success: true });
  } catch (err) { next(err); }
});

router.post('/:id/read', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    await markNotificationRead(req.params.id, userId);
    res.json({ success: true });
  } catch (err) { next(err); }
});

// ── Browser push subscriptions ────────────────────────────────────────────────

// Returns the VAPID public key so the frontend can subscribe
router.get('/push/vapid-key', (_req: Request, res: Response) => {
  const key = process.env.VAPID_PUBLIC_KEY ?? '';
  res.json({ success: true, data: { publicKey: key } });
});

router.post('/push/subscribe', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    const { endpoint, keys } = req.body;
    if (!endpoint || !keys?.p256dh || !keys?.auth) {
      res.status(400).json({ error: { message: 'endpoint and keys (p256dh, auth) are required' } });
      return;
    }
    const userAgent = req.headers['user-agent'];
    await saveSubscription(userId, { endpoint, keys }, userAgent);
    res.json({ success: true });
  } catch (err) { next(err); }
});

router.post('/push/unsubscribe', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    const { endpoint } = req.body;
    if (!endpoint) {
      res.status(400).json({ error: { message: 'endpoint is required' } });
      return;
    }
    await deleteSubscription(userId, endpoint);
    res.json({ success: true });
  } catch (err) { next(err); }
});

// ── Notification preferences ──────────────────────────────────────────────────

router.get('/preferences', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    const prefs = await getPreferences(userId);
    res.json({ success: true, data: prefs });
  } catch (err) { next(err); }
});

router.patch('/preferences', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req as any).userId as string;
    const prefs = await upsertPreferences(userId, req.body);
    res.json({ success: true, data: prefs });
  } catch (err) { next(err); }
});

export default router;
