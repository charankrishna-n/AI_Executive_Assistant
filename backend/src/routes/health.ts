import { Router, Request, Response } from 'express';
import { checkDatabaseConnection } from '../config/database';

const router = Router();

router.get('/health', async (_req: Request, res: Response) => {
  const dbConnected = await checkDatabaseConnection().catch(() => false);
  const status = dbConnected ? 'ok' : 'degraded';

  res.status(dbConnected ? 200 : 503).json({
    status,
    timestamp: new Date().toISOString(),
    services: {
      api: 'ok',
      database: dbConnected ? 'ok' : 'unreachable',
    },
  });
});

export default router;
