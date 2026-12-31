import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as ctrl from './chatbot.controller';

const router = Router();

const wrap = (fn: Function) => (req: any, res: any, next: any) =>
  fn(req, res, next).catch(next);

router.get('/conversations', requireAuth, wrap(ctrl.listConversations));
router.post('/conversations', requireAuth, wrap(ctrl.createConversation));
router.delete('/conversations/:id', requireAuth, wrap(ctrl.deleteConversation));
router.get('/conversations/:id/messages', requireAuth, wrap(ctrl.getMessages));
router.post('/conversations/:id/messages', requireAuth, wrap(ctrl.sendMessage));
router.post('/conversations/:id/messages/stream', requireAuth, wrap(ctrl.sendMessageStream));
router.post('/index', requireAuth, wrap(ctrl.indexDocument));

export default router;
