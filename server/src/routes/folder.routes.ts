import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

const folderVisibilitySchema = z.enum(['PUBLIC', 'PRIVATE']);

const createFolderSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio.').max(200, 'Máximo 200 caracteres.'),
  visibility: folderVisibilitySchema.default('PUBLIC'),
});

const updateFolderSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio.').max(200, 'Máximo 200 caracteres.').optional(),
  visibility: folderVisibilitySchema.optional(),
});

const reorderQuizSchema = z.object({
  quizIds: z.array(z.string().min(1)).min(1, 'Debe incluir al menos un cuestionario.'),
});

function toFolder(folder: {
  id: string;
  title: string;
  visibility: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  _count?: { quizzes: number };
  user?: { id: string; username: string };
  quizzes?: Array<{ id: string; quizId: string; orderIndex: number; quiz: any }>;
}) {
  return {
    id: folder.id,
    title: folder.title,
    visibility: folder.visibility as 'PUBLIC' | 'PRIVATE',
    userId: folder.userId,
    createdAt: folder.createdAt.toISOString(),
    updatedAt: folder.updatedAt.toISOString(),
    quizCount: folder._count?.quizzes ?? 0,
    owner: folder.user ? { id: folder.user.id, username: folder.user.username } : undefined,
  };
}

// Crear carpeta
router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = createFolderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const { title, visibility } = parsed.data;

  const folder = await prisma.folder.create({
    data: {
      title,
      visibility,
      userId: req.user!.userId,
    },
  });

  res.status(201).json({ folder: toFolder(folder) });
});

// Mis carpetas
router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
  const folders = await prisma.folder.findMany({
    where: { userId: req.user!.userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { id: true, username: true } },
      _count: { select: { quizzes: true } },
    },
  });

  res.json({ folders: folders.map((f) => toFolder(f)) });
});

// Carpetas públicas (catálogo de otros usuarios)
router.get('/public', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const folders = await prisma.folder.findMany({
    where: { visibility: 'PUBLIC' },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { id: true, username: true } },
      _count: { select: { quizzes: true } },
    },
  });

  res.json({
    folders: folders.map((f) => ({
      ...toFolder(f),
      isOwner: f.userId === req.user?.userId,
    })),
  });
});

// Detalle de carpeta con cuestionarios ordenados
router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const folder = await prisma.folder.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true } },
      quizzes: {
        orderBy: { orderIndex: 'asc' },
        include: {
          quiz: {
            include: {
              author: { select: { id: true, username: true } },
              _count: { select: { questions: true } },
            },
          },
        },
      },
    },
  });

  if (!folder) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }

  if (folder.visibility !== 'PUBLIC' && folder.userId !== req.user?.userId) {
    res.status(403).json({ error: 'Esta carpeta es privada.' });
    return;
  }

  const isOwner = folder.userId === req.user?.userId;

  res.json({
    folder: {
      ...toFolder(folder),
      isOwner,
    },
    quizzes: folder.quizzes.map((fq) => ({
      id: fq.quiz.id,
      title: fq.quiz.title,
      description: fq.quiz.description,
      coverImageUrl: fq.quiz.coverImageUrl,
      visibility: fq.quiz.visibility,
      questionCount: fq.quiz._count.questions,
      author: fq.quiz.author,
      orderIndex: fq.orderIndex,
    })),
  });
});

// Editar carpeta
router.put('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const existing = await prisma.folder.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }
  if (existing.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de esta carpeta.' });
    return;
  }

  const parsed = updateFolderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const folder = await prisma.folder.update({
    where: { id },
    data: parsed.data,
  });

  res.json({ folder: toFolder(folder) });
});

// Eliminar carpeta
router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const existing = await prisma.folder.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }
  if (existing.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de esta carpeta.' });
    return;
  }

  await prisma.folder.delete({ where: { id } });
  res.json({ ok: true });
});

// Añadir cuestionario público a la carpeta
router.post('/:folderId/quizzes/:quizId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const folderId = String(req.params.folderId);
  const quizId = String(req.params.quizId);

  const folder = await prisma.folder.findUnique({ where: { id: folderId } });
  if (!folder) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }
  if (folder.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de esta carpeta.' });
    return;
  }

  const quiz = await prisma.quiz.findUnique({ where: { id: quizId } });
  if (!quiz) {
    res.status(404).json({ error: 'Cuestionario no encontrado.' });
    return;
  }
  if (quiz.visibility !== 'PUBLIC') {
    res.status(403).json({ error: 'Solo puedes añadir cuestionarios públicos.' });
    return;
  }

  const existing = await prisma.folderQuiz.findUnique({
    where: { folderId_quizId: { folderId, quizId } },
  });
  if (existing) {
    res.status(400).json({ error: 'El cuestionario ya está en esta carpeta.' });
    return;
  }

  const maxOrder = await prisma.folderQuiz.aggregate({
    where: { folderId },
    _max: { orderIndex: true },
  });
  const nextOrder = Number(maxOrder._max.orderIndex ?? -1) + 1;

  await prisma.folderQuiz.create({
    data: { folderId, quizId, orderIndex: nextOrder },
  });

  res.status(201).json({ ok: true });
});

// Quitar cuestionario de la carpeta
router.delete('/:folderId/quizzes/:quizId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const folderId = String(req.params.folderId);
  const quizId = String(req.params.quizId);

  const folder = await prisma.folder.findUnique({ where: { id: folderId } });
  if (!folder) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }
  if (folder.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de esta carpeta.' });
    return;
  }

  await prisma.folderQuiz.deleteMany({ where: { folderId, quizId } });
  res.json({ ok: true });
});

// Reordenar cuestionarios de la carpeta
router.put('/:folderId/order', requireAuth, async (req: AuthenticatedRequest, res) => {
  const folderId = String(req.params.folderId);
  const parsed = reorderQuizSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Orden inválido.' });
    return;
  }

  const folder = await prisma.folder.findUnique({ where: { id: folderId } });
  if (!folder) {
    res.status(404).json({ error: 'Carpeta no encontrada.' });
    return;
  }
  if (folder.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de esta carpeta.' });
    return;
  }

  const { quizIds } = parsed.data;

  // Verificar que todos pertenecen a la carpeta
  const existingQuizIds = await prisma.folderQuiz.findMany({
    where: { folderId },
    select: { quizId: true },
  });
  const existingIdsSet = new Set(existingQuizIds.map((r) => r.quizId));
  const missing = quizIds.filter((id) => !existingIdsSet.has(id));
  if (missing.length > 0) {
    res.status(400).json({ error: 'Algunos cuestionarios no pertenecen a esta carpeta.' });
    return;
  }

  await prisma.$transaction(
    quizIds.map((quizId, index) =>
      prisma.folderQuiz.updateMany({
        where: { folderId, quizId },
        data: { orderIndex: index },
      })
    )
  );

  res.json({ ok: true });
});

// Info pública de usuario
router.get('/users/:userId', async (req, res) => {
  const userId = String(req.params.userId);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true },
  });
  if (!user) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }
  res.json({ user });
});

// Carpetas públicas de un usuario (para su perfil)
router.get('/users/:userId/folders', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.params.userId);
  const folders = await prisma.folder.findMany({
    where: { userId, visibility: 'PUBLIC' },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { quizzes: true } },
    },
  });

  res.json({
    folders: folders.map((f) => toFolder(f)),
  });
});

// Cuestionarios públicos de un usuario (para su perfil)
router.get('/users/:userId/quizzes', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.params.userId);
  const quizzes = await prisma.quiz.findMany({
    where: { authorId: userId, visibility: 'PUBLIC' },
    orderBy: { updatedAt: 'desc' },
    include: {
      author: { select: { id: true, username: true } },
      _count: { select: { questions: true } },
    },
  });

  const favoriteIds = await getFavoriteIds(
    req.user?.userId,
    quizzes.map((q) => q.id)
  );

  res.json({
    quizzes: quizzes.map((quiz) => toQuizSummary(quiz, favoriteIds.has(quiz.id))),
  });
});

// Favoritos públicos de un usuario (para su perfil)
router.get('/users/:userId/favorites', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.params.userId);
  const favorites = await prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      quiz: {
        include: {
          author: { select: { id: true, username: true } },
          _count: { select: { questions: true } },
        },
      },
    },
  });

  res.json({
    quizzes: favorites.map((favorite) => toQuizSummary(favorite.quiz, true)),
  });
});

// Flashcards públicas de un usuario (para su perfil)
router.get('/users/:userId/flashcards', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const userId = String(req.params.userId);
  const sets = await prisma.flashcardSet.findMany({
    where: { userId, visibility: 'PUBLIC' },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { flashcards: true } },
    },
  });

  res.json({
    sets: sets.map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description ?? '',
      visibility: s.visibility,
      userId: s.userId,
      cardCount: s._count.flashcards,
      createdAt: s.createdAt.toISOString(),
      updatedAt: s.updatedAt.toISOString(),
    })),
  });
});

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === 'string') : [];
  } catch {
    return [];
  }
}

function toQuizSummary<T extends { tags: string }>(quiz: T, isFavorite: boolean) {
  return {
    ...quiz,
    tags: parseTags(quiz.tags),
    isFavorite,
  };
}

async function getFavoriteIds(userId: string | undefined, quizIds: string[]): Promise<Set<string>> {
  if (!userId || quizIds.length === 0) return new Set();
  const rows = await prisma.favorite.findMany({
    where: { userId, quizId: { in: quizIds } },
    select: { quizId: true },
  });
  return new Set(rows.map((row) => row.quizId));
}

export default router;
