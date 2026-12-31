import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as controller from './email.controller';

const router = Router();

// OAuth — callback does NOT require auth (Google redirects here)
router.get('/connect', requireAuth, controller.connectGmail);
router.get('/callback', controller.oauthCallback);

// All other routes require auth
router.get('/status', requireAuth, controller.getStatus);
router.post('/disconnect', requireAuth, controller.disconnect);
router.get('/messages', requireAuth, controller.listMessages);
router.get('/messages/:messageId', requireAuth, controller.getMessage);
router.get('/search', requireAuth, controller.searchMessages);
router.post('/send', requireAuth, controller.sendEmail);
router.post('/drafts', requireAuth, controller.createDraft);
router.patch('/messages/:messageId/read', requireAuth, controller.markRead);
router.patch('/messages/:messageId/archive', requireAuth, controller.archiveMessage);

export default router;
