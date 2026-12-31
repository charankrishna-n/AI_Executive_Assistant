import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as controller from './reminders.controller';

const router = Router();

router.get('/', requireAuth, controller.listReminders);
router.post('/', requireAuth, controller.createReminder);
router.get('/:id', requireAuth, controller.getReminder);
router.patch('/:id', requireAuth, controller.updateReminder);
router.delete('/:id', requireAuth, controller.deleteReminder);
router.post('/:id/snooze', requireAuth, controller.snoozeReminder);
router.post('/:id/dismiss', requireAuth, controller.dismissReminder);
router.post('/:id/complete', requireAuth, controller.completeReminder);

export default router;
