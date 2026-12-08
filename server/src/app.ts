import fs from 'fs';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import quizRoutes from './routes/quiz.routes';
import soloRoutes from './routes/solo.routes';
import uploadRoutes, { UPLOADS_DIR } from './routes/upload.routes';

export function createApp() {
  const app = express();

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '6mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/quizzes', quizRoutes);
  app.use('/api/solo', soloRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });

  return app;
}
