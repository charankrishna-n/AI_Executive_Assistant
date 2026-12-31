import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../../middleware/auth';
import * as controller from './documents.controller';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024 }, // 20 MB
});

router.post('/', requireAuth, upload.single('file'), controller.uploadDocument);
router.get('/', requireAuth, controller.listDocuments);
router.get('/:id', requireAuth, controller.getDocument);
router.delete('/:id', requireAuth, controller.deleteDocument);
router.patch('/:id/rename', requireAuth, controller.renameDocument);
router.get('/:id/download', requireAuth, controller.getDownloadUrl);
router.post('/:id/retry', requireAuth, controller.retryProcessing);
router.post('/:id/index', requireAuth, controller.indexForRag);

export default router;
