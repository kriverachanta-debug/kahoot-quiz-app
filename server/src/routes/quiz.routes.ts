import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

const optionInputSchema = z.object({
  text: z.string().trim().min(1, 'La opción no puede estar vacía'),
  isCorrect: z.boolean().default(false),
  matchPairText: z.string().trim().optional().nullable(),
});

const imageUrlSchema = z
  .string()
  .trim()
  .max(1024)
  .optional()
  .nullable()
  .transform((value) => (value && value.length > 0 ? value : null))
  .refine(
    (value) =>
      value === null ||
      value.startsWith('/uploads/') ||
      /^https?:\/\//i.test(value),
    'URL de imagen inválida.'
  );

const questionInputSchema = z
  .object({
    type: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'MATCHING']),
    prompt: z.string().trim().min(1, 'La pregunta no puede estar vacía'),
    timeLimitSec: z.number().int().min(5).max(180).default(20),
    basePoints: z.number().int().min(100).max(5000).default(1000),
    imageUrl: imageUrlSchema,
    options: z.array(optionInputSchema).min(2, 'Cada pregunta necesita al menos 2 opciones'),
  })
  .superRefine((q, ctx) => {
    if (q.type === 'SINGLE_CHOICE') {
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (correctCount !== 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Las preguntas de opción única deben tener exactamente 1 respuesta correcta.',
        });
      }
    } else if (q.type === 'MULTIPLE_CHOICE') {
      const correctCount = q.options.filter((o) => o.isCorrect).length;
      if (correctCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Las preguntas de opción múltiple deben tener al menos 1 respuesta correcta.',
        });
      }
    } else if (q.type === 'MATCHING') {
      const invalidPair = q.options.some((o) => !o.matchPairText || o.matchPairText.trim().length === 0);
      if (invalidPair) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'En enlazar respuestas, cada par debe tener texto en ambas columnas.',
        });
      }
    }
  });

const quizPayloadSchema = z.object({
  title: z.string().trim().min(2, 'El título debe tener al menos 2 caracteres').max(120),
  description: z.string().trim().max(500).default(''),
  visibility: z.enum(['PUBLIC', 'PRIVATE']).default('PRIVATE'),
  questionOrder: z.enum(['SEQUENTIAL', 'RANDOM']).default('SEQUENTIAL'),
  coverImageUrl: imageUrlSchema,
  tags: z.array(z.string().trim().min(1).max(24)).max(8, 'Máximo 8 etiquetas').default([]),
  questions: z.array(questionInputSchema).min(1, 'El cuestionario debe tener al menos 1 pregunta'),
});

function parseTags(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((tag): tag is string => typeof tag === 'string') : [];
  } catch {
    return [];
  }
}

function serializeTags(tags: string[]): string {
  return JSON.stringify(Array.from(new Set(tags.map((tag) => tag.trim()).filter(Boolean))));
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

router.get('/public', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const quizzes = await prisma.quiz.findMany({
    where: {
      visibility: 'PUBLIC',
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { tags: { contains: q } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      author: { select: { id: true, username: true } },
      _count: { select: { questions: true } },
    },
  });

  const favoriteIds = await getFavoriteIds(
    req.user?.userId,
    quizzes.map((quiz) => quiz.id)
  );

  res.json({
    quizzes: quizzes.map((quiz) => toQuizSummary(quiz, favoriteIds.has(quiz.id))),
  });
});

router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
  const quizzes = await prisma.quiz.findMany({
    where: { authorId: req.user!.userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      author: { select: { id: true, username: true } },
      _count: { select: { questions: true } },
    },
  });

  const favoriteIds = await getFavoriteIds(
    req.user?.userId,
    quizzes.map((quiz) => quiz.id)
  );

  res.json({
    quizzes: quizzes.map((quiz) => toQuizSummary(quiz, favoriteIds.has(quiz.id))),
  });
});

router.get('/favorites', requireAuth, async (req: AuthenticatedRequest, res) => {
  const favorites = await prisma.favorite.findMany({
    where: { userId: req.user!.userId },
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

router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const quiz = await prisma.quiz.findUnique({
    where: { id },
    include: {
      author: { select: { id: true, username: true } },
      questions: {
        orderBy: { orderIndex: 'asc' },
        include: {
          options: { orderBy: { orderIndex: 'asc' } },
        },
      },
    },
  });

  if (!quiz) {
    res.status(404).json({ error: 'Cuestionario no encontrado.' });
    return;
  }

  const isAuthor = req.user?.userId === quiz.authorId;
  if (quiz.visibility !== 'PUBLIC' && !isAuthor) {
    res.status(403).json({ error: 'Este cuestionario es privado.' });
    return;
  }

  // Only the author receives full answer keys for editing
  if (!isAuthor) {
    res.json({
      quiz: {
        id: quiz.id,
        title: quiz.title,
        description: quiz.description,
        visibility: quiz.visibility,
        questionOrder: quiz.questionOrder,
        coverImageUrl: quiz.coverImageUrl,
        tags: parseTags(quiz.tags),
        author: quiz.author,
        questionCount: quiz.questions.length,
      },
    });
    return;
  }

  res.json({ quiz: toQuizSummary(quiz, false) });
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = quizPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de cuestionario inválidos' });
    return;
  }

  const { title, description, visibility, questionOrder, coverImageUrl, tags, questions } =
    parsed.data;

  const created = await prisma.quiz.create({
    data: {
      authorId: req.user!.userId,
      title,
      description,
      visibility,
      questionOrder,
      coverImageUrl,
      tags: serializeTags(tags),
      questions: {
        create: questions.map((q, qIdx) => ({
          orderIndex: qIdx,
          type: q.type,
          prompt: q.prompt,
          imageUrl: q.imageUrl,
          timeLimitSec: q.timeLimitSec,
          basePoints: q.basePoints,
          options: {
            create: q.options.map((opt, oIdx) => ({
              orderIndex: oIdx,
              text: opt.text,
              isCorrect: q.type === 'MATCHING' ? true : opt.isCorrect,
              matchPairText: q.type === 'MATCHING' ? (opt.matchPairText ?? '') : null,
            })),
          },
        })),
      },
    },
    include: {
      questions: {
        orderBy: { orderIndex: 'asc' },
        include: { options: { orderBy: { orderIndex: 'asc' } } },
      },
    },
  });

  res.status(201).json({ quiz: toQuizSummary(created, false) });
});

router.put('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = await prisma.quiz.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Cuestionario no encontrado.' });
    return;
  }
  if (existing.authorId !== req.user!.userId) {
    res.status(403).json({ error: 'No tienes permiso para editar este cuestionario.' });
    return;
  }

  const parsed = quizPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de cuestionario inválidos' });
    return;
  }

  const { title, description, visibility, questionOrder, coverImageUrl, tags, questions } =
    parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.question.deleteMany({ where: { quizId: existing.id } });
    return tx.quiz.update({
      where: { id: existing.id },
      data: {
        title,
        description,
        visibility,
        questionOrder,
        coverImageUrl,
        tags: serializeTags(tags),
        questions: {
          create: questions.map((q, qIdx) => ({
            orderIndex: qIdx,
            type: q.type,
            prompt: q.prompt,
            imageUrl: q.imageUrl,
            timeLimitSec: q.timeLimitSec,
            basePoints: q.basePoints,
            options: {
              create: q.options.map((opt, oIdx) => ({
                orderIndex: oIdx,
                text: opt.text,
                isCorrect: q.type === 'MATCHING' ? true : opt.isCorrect,
                matchPairText: q.type === 'MATCHING' ? (opt.matchPairText ?? '') : null,
              })),
            },
          })),
        },
      },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: { options: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });
  });

  res.json({ quiz: toQuizSummary(updated, false) });
});

router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const existing = await prisma.quiz.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Cuestionario no encontrado.' });
    return;
  }
  if (existing.authorId !== req.user!.userId) {
    res.status(403).json({ error: 'No tienes permiso para eliminar este cuestionario.' });
    return;
  }

  await prisma.quiz.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

router.post('/:id/favorite', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const quiz = await prisma.quiz.findUnique({
    where: { id },
    select: { id: true, visibility: true, authorId: true },
  });

  if (!quiz) {
    res.status(404).json({ error: 'Cuestionario no encontrado.' });
    return;
  }

  if (quiz.visibility !== 'PUBLIC' && quiz.authorId !== req.user!.userId) {
    res.status(403).json({ error: 'Solo puedes guardar cuestionarios públicos.' });
    return;
  }

  await prisma.favorite.upsert({
    where: { userId_quizId: { userId: req.user!.userId, quizId: quiz.id } },
    create: { userId: req.user!.userId, quizId: quiz.id },
    update: {},
  });

  res.status(201).json({ ok: true, isFavorite: true });
});

router.delete('/:id/favorite', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  await prisma.favorite.deleteMany({
    where: { userId: req.user!.userId, quizId: id },
  });

  res.json({ ok: true, isFavorite: false });
});

export default router;
