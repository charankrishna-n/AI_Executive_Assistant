import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as controller from './calendar.controller';

const router = Router();

router.get('/connect', requireAuth, controller.connectCalendar);
router.get('/callback', controller.oauthCallback);

router.get('/status', requireAuth, controller.getStatus);
router.post('/disconnect', requireAuth, controller.disconnect);
router.get('/events', requireAuth, controller.listEvents);
router.get('/events/:eventId', requireAuth, controller.getEvent);
router.post('/events', requireAuth, controller.createEvent);
router.patch('/events/:eventId', requireAuth, controller.updateEvent);
router.delete('/events/:eventId', requireAuth, controller.deleteEvent);
router.get('/availability', requireAuth, controller.getAvailability);

export default router;
