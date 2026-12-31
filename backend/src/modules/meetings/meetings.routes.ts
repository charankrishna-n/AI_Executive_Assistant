import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../../middleware/auth';
import * as controller from './meetings.controller';

const router = Router();

// 100 MB limit, memory storage (buffer passed to Supabase Storage)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 },
});

router.post('/', requireAuth, controller.createMeeting);
router.get('/', requireAuth, controller.listMeetings);
router.get('/:id', requireAuth, controller.getMeeting);
router.delete('/:id', requireAuth, controller.deleteMeeting);
router.patch('/:id/rename', requireAuth, controller.renameMeeting);

router.post('/:id/audio', requireAuth, upload.single('audio'), controller.uploadAudio);
router.get('/:id/audio-url', requireAuth, controller.getAudioUrl);
router.post('/:id/retry', requireAuth, controller.retryProcessing);

router.patch('/:id/action-items/:itemId', requireAuth, controller.updateActionItem);
router.delete('/:id/action-items/:itemId', requireAuth, controller.deleteActionItem);

router.patch('/:id/speakers', requireAuth, controller.renameSpeaker);

export default router;
