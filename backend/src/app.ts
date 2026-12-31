import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config/env';
import { checkDatabaseConnection } from './config/database';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler, notFound } from './middleware/errorHandler';
import healthRouter from './routes/health';
import emailRouter from './modules/email/email.routes';
import calendarRouter from './modules/calendar/calendar.routes';
import meetingsRouter from './modules/meetings/meetings.routes';
import documentsRouter from './modules/documents/documents.routes';
import chatbotRouter from './modules/chatbot/chatbot.routes';
import tasksRouter from './modules/tasks/tasks.routes';
import remindersRouter from './modules/reminders/reminders.routes';
import notificationsRouter from './modules/notifications/notifications.routes';
import { startScheduler } from './modules/notifications/notifications.scheduler';
import { initWebPush } from './modules/notifications/notifications.push';

const app = express();

// Security & parsing
app.use(helmet());
app.use(cors({ origin: config.allowedOrigins, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// Routes
app.use('/api', healthRouter);
app.use('/api/v1/oauth/google/email', emailRouter);
app.use('/api/v1/oauth/google/calendar', calendarRouter);
app.use('/api/v1/meetings', meetingsRouter);
app.use('/api/v1/documents', documentsRouter);
app.use('/api/v1/chat', chatbotRouter);
app.use('/api/v1/tasks', tasksRouter);
app.use('/api/v1/reminders', remindersRouter);
app.use('/api/v1/notifications', notificationsRouter);

// 404 & error handling
app.use(notFound);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`AI Executive Assistant API running on port ${config.port} [${config.nodeEnv}]`);
  checkDatabaseConnection().then(ok => {
    if (!ok) console.error('[DB] WARNING: Database connection failed — check .env credentials');
  });

  // Initialise Web Push VAPID
  initWebPush();

  // Start reminder scheduler
  startScheduler();

  // Auto-index any completed documents that haven't been indexed yet
  import('./modules/chatbot/chatbot.service').then(({ indexAllUnindexedDocuments }) => {
    indexAllUnindexedDocuments().catch(err =>
      console.warn('[RAG] Startup indexing failed:', err.message)
    );
  });
});

export default app;
