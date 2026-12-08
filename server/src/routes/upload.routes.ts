import { randomUUID } from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';

const router = Router();

export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const uploadSchema = z.object({
  dataUrl: z.string().min(10),
});

router.post('/image', requireAuth, (req, res) => {
  const parsed = uploadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Imagen inválida.' });
    return;
  }

  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(parsed.data.dataUrl);
  if (!match) {
    res.status(400).json({ error: 'Formato de imagen no soportado.' });
    return;
  }

  const mime = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) {
    res.status(400).json({ error: 'Usa PNG, JPG, WEBP o GIF.' });
    return;
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 4 * 1024 * 1024) {
    res.status(413).json({ error: 'La imagen no debe superar 4 MB.' });
    return;
  }

  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const filename = `${randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);

  res.status(201).json({ url: `/uploads/${filename}` });
});

export default router;
