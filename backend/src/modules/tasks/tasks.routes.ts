import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import * as controller from './tasks.controller';

const router = Router();

router.get('/stats', requireAuth, controller.getStats);
router.get('/', requireAuth, controller.listTasks);
router.post('/', requireAuth, controller.createTask);
router.get('/:id', requireAuth, controller.getTask);
router.patch('/:id', requireAuth, controller.updateTask);
router.delete('/:id', requireAuth, controller.deleteTask);

export default router;
