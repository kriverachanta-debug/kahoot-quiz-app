import fs from 'fs';
import path from 'path';
import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import quizRoutes from './routes/quiz.routes';
import soloRoutes from './routes/solo.routes';
import folderRoutes from './routes/folder.routes';
import flashcardRoutes from './routes/flashcard.routes';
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
  app.use('/api/folders', folderRoutes);
  app.use('/api/flashcards', flashcardRoutes);
  app.use('/api/uploads', uploadRoutes);

  const clientDistDir =
    process.env.CLIENT_DIST_DIR || path.resolve(__dirname, '../../client/dist');
  const indexHtmlPath = path.join(clientDistDir, 'index.html');

  if (fs.existsSync(indexHtmlPath)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (
        req.path.startsWith('/api') ||
        req.path.startsWith('/uploads') ||
        req.path.startsWith('/socket.io')
      ) {
        return next();
      }
      res.sendFile(indexHtmlPath);
    });
  }

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  });

  return app;
}
