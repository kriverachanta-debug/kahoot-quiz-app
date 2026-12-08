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

const questionInputSchema = z
  .object({
    type: z.enum(['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'MATCHING']),
    prompt: z.string().trim().min(1, 'La pregunta no puede estar vacía'),
    timeLimitSec: z.number().int().min(5).max(180).default(20),
    basePoints: z.number().int().min(100).max(5000).default(1000),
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
  questions: z.array(questionInputSchema).min(1, 'El cuestionario debe tener al menos 1 pregunta'),
});

router.get('/public', async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const quizzes = await prisma.quiz.findMany({
    where: {
      visibility: 'PUBLIC',
      ...(q
        ? {
            OR: [{ title: { contains: q } }, { description: { contains: q } }],
          }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      author: { select: { id: true, username: true } },
      _count: { select: { questions: true } },
    },
  });

  res.json({ quizzes });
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

  res.json({ quizzes });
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
        author: quiz.author,
        questionCount: quiz.questions.length,
      },
    });
    return;
  }

  res.json({ quiz });
});

router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = quizPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos de cuestionario inválidos' });
    return;
  }

  const { title, description, visibility, questionOrder, questions } = parsed.data;

  const created = await prisma.quiz.create({
    data: {
      authorId: req.user!.userId,
      title,
      description,
      visibility,
      questionOrder,
      questions: {
        create: questions.map((q, qIdx) => ({
          orderIndex: qIdx,
          type: q.type,
          prompt: q.prompt,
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

  res.status(201).json({ quiz: created });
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

  const { title, description, visibility, questionOrder, questions } = parsed.data;

  const updated = await prisma.$transaction(async (tx) => {
    await tx.question.deleteMany({ where: { quizId: existing.id } });
    return tx.quiz.update({
      where: { id: existing.id },
      data: {
        title,
        description,
        visibility,
        questionOrder,
        questions: {
          create: questions.map((q, qIdx) => ({
            orderIndex: qIdx,
            type: q.type,
            prompt: q.prompt,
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

  res.json({ quiz: updated });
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

export default router;
