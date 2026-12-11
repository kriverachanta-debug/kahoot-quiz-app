import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';

const router = Router();

const flashcardVisibilitySchema = z.enum(['PUBLIC', 'PRIVATE']);

const createFlashcardSetSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio.').max(200, 'Máximo 200 caracteres.'),
  description: z.string().trim().max(1000).optional().default(''),
  visibility: flashcardVisibilitySchema.default('PUBLIC'),
});

const updateFlashcardSetSchema = z.object({
  title: z.string().trim().min(1, 'El título es obligatorio.').max(200, 'Máximo 200 caracteres.').optional(),
  description: z.string().trim().max(1000).optional(),
  visibility: flashcardVisibilitySchema.optional(),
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

const createFlashcardSchema = z.object({
  front: z.string().trim().max(2000).optional(),
  back: z.string().trim().max(2000).optional(),
  frontImageUrl: imageUrlSchema,
  backImageUrl: imageUrlSchema,
}).superRefine((data, ctx) => {
  if ((!data.front || data.front.trim().length === 0) && !data.frontImageUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'La cara delantera debe tener texto o una imagen.',
      path: ['front'],
    });
  }
  if ((!data.back || data.back.trim().length === 0) && !data.backImageUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'La cara trasera debe tener texto o una imagen.',
      path: ['back'],
    });
  }
});

const updateFlashcardSchema = z.object({
  front: z.string().trim().max(2000).optional(),
  back: z.string().trim().max(2000).optional(),
  frontImageUrl: imageUrlSchema,
  backImageUrl: imageUrlSchema,
}).superRefine((data, ctx) => {
  if (data.front !== undefined && (!data.front || data.front.trim().length === 0) && !data.frontImageUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'La cara delantera debe tener texto o una imagen.',
      path: ['front'],
    });
  }
  if (data.back !== undefined && (!data.back || data.back.trim().length === 0) && !data.backImageUrl) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'La cara trasera debe tener texto o una imagen.',
      path: ['back'],
    });
  }
});

const reorderFlashcardsSchema = z.object({
  cardIds: z.array(z.string().min(1)).min(1, 'Debe incluir al menos una tarjeta.'),
});

function toFlashcardSet(set: {
  id: string;
  title: string;
  description: string | null;
  visibility: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
  _count?: { flashcards: number };
  user?: { id: string; username: string };
  flashcards?: Array<{ id: string; front: string | null; back: string | null; frontImageUrl: string | null; backImageUrl: string | null; orderIndex: number }>;
}) {
  return {
    id: set.id,
    title: set.title,
    description: set.description ?? '',
    visibility: set.visibility as 'PUBLIC' | 'PRIVATE',
    userId: set.userId,
    createdAt: set.createdAt.toISOString(),
    updatedAt: set.updatedAt.toISOString(),
    cardCount: set._count?.flashcards ?? 0,
    owner: set.user ? { id: set.user.id, username: set.user.username } : undefined,
  };
}

// Listar mis sets de flashcards
router.get('/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
  const sets = await prisma.flashcardSet.findMany({
    where: { userId: req.user!.userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      _count: { select: { flashcards: true } },
    },
  });

  res.json({ sets: sets.map((s) => toFlashcardSet(s)) });
});

// Listar sets públicos
router.get('/public', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const sets = await prisma.flashcardSet.findMany({
    where: { visibility: 'PUBLIC' },
    orderBy: { updatedAt: 'desc' },
    include: {
      user: { select: { id: true, username: true } },
      _count: { select: { flashcards: true } },
    },
  });

  res.json({
    sets: sets.map((s) => ({
      ...toFlashcardSet(s),
      isOwner: s.userId === req.user?.userId,
    })),
  });
});

// Detalle de un set con sus tarjetas ordenadas
router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const set = await prisma.flashcardSet.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, username: true } },
      flashcards: {
        orderBy: { orderIndex: 'asc' },
      },
    },
  });

  if (!set) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }

  if (set.visibility !== 'PUBLIC' && set.userId !== req.user?.userId) {
    res.status(403).json({ error: 'Este set es privado.' });
    return;
  }

  const isOwner = set.userId === req.user?.userId;

  res.json({
    set: {
      ...toFlashcardSet(set),
      isOwner,
    },
    flashcards: set.flashcards.map((fc) => ({
      id: fc.id,
      front: fc.front,
      back: fc.back,
      frontImageUrl: fc.frontImageUrl,
      backImageUrl: fc.backImageUrl,
      orderIndex: fc.orderIndex,
    })),
  });
});

// Crear un set de flashcards
router.post('/', requireAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = createFlashcardSetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const { title, description, visibility } = parsed.data;

  const flashcardSet = await prisma.flashcardSet.create({
    data: {
      title,
      description,
      visibility,
      userId: req.user!.userId,
    },
  });

  res.status(201).json({ set: toFlashcardSet(flashcardSet) });
});

// Editar un set
router.put('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const existing = await prisma.flashcardSet.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (existing.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  const parsed = updateFlashcardSetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const set = await prisma.flashcardSet.update({
    where: { id },
    data: parsed.data,
  });

  res.json({ set: toFlashcardSet(set) });
});

// Eliminar un set
router.delete('/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);

  const existing = await prisma.flashcardSet.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (existing.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  await prisma.flashcardSet.delete({ where: { id } });
  res.json({ ok: true });
});

// Agregar una tarjeta a un set
router.post('/:setId/cards', requireAuth, async (req: AuthenticatedRequest, res) => {
  const setId = String(req.params.setId);
  const parsed = createFlashcardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const set = await prisma.flashcardSet.findUnique({ where: { id: setId } });
  if (!set) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  const { front, back, frontImageUrl, backImageUrl } = parsed.data;

  const maxOrder = await prisma.flashcard.aggregate({
    where: { setId },
    _max: { orderIndex: true },
  });
  const nextOrder = Number(maxOrder._max.orderIndex ?? -1) + 1;

  const card = await prisma.flashcard.create({
    data: {
      setId,
      front: front ?? '',
      back: back ?? '',
      frontImageUrl,
      backImageUrl,
      orderIndex: nextOrder,
    },
  });

  res.status(201).json({ card: { id: card.id, front: card.front, back: card.back, frontImageUrl: card.frontImageUrl, backImageUrl: card.backImageUrl, orderIndex: card.orderIndex } });
});

// Editar una tarjeta
router.put('/cards/:cardId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const cardId = String(req.params.cardId);
  const parsed = updateFlashcardSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
    return;
  }

  const card = await prisma.flashcard.findUnique({ where: { id: cardId } });
  if (!card) {
    res.status(404).json({ error: 'Tarjeta no encontrada.' });
    return;
  }

  const set = await prisma.flashcardSet.findUnique({ where: { id: card.setId } });
  if (!set || set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No tienes permiso para editar esta tarjeta.' });
    return;
  }

  const { front, back, frontImageUrl, backImageUrl } = parsed.data;

  const updated = await prisma.flashcard.update({
    where: { id: cardId },
    data: {
      ...(front !== undefined && { front }),
      ...(back !== undefined && { back }),
      ...(frontImageUrl !== undefined && { frontImageUrl }),
      ...(backImageUrl !== undefined && { backImageUrl }),
    },
  });

  res.json({ card: { id: updated.id, front: updated.front, back: updated.back, frontImageUrl: updated.frontImageUrl, backImageUrl: updated.backImageUrl, orderIndex: updated.orderIndex } });
});

// Eliminar una tarjeta
router.delete('/cards/:cardId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const cardId = String(req.params.cardId);

  const card = await prisma.flashcard.findUnique({ where: { id: cardId } });
  if (!card) {
    res.status(404).json({ error: 'Tarjeta no encontrada.' });
    return;
  }

  const set = await prisma.flashcardSet.findUnique({ where: { id: card.setId } });
  if (!set || set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No tienes permiso para eliminar esta tarjeta.' });
    return;
  }

  await prisma.flashcard.delete({ where: { id: cardId } });
  res.json({ ok: true });
});

// Reordenar tarjetas de un set
router.put('/:setId/order', requireAuth, async (req: AuthenticatedRequest, res) => {
  const setId = String(req.params.setId);
  const parsed = reorderFlashcardsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Orden inválido.' });
    return;
  }

  const set = await prisma.flashcardSet.findUnique({ where: { id: setId } });
  if (!set) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  const { cardIds } = parsed.data;

  const existingCardIds = await prisma.flashcard.findMany({
    where: { setId },
    select: { id: true },
  });
  const existingIdsSet = new Set(existingCardIds.map((r) => r.id));
  const missing = cardIds.filter((id) => !existingIdsSet.has(id));
  if (missing.length > 0) {
    res.status(400).json({ error: 'Algunas tarjetas no pertenecen a este set.' });
    return;
  }

  await prisma.$transaction(
    cardIds.map((cardId, index) =>
      prisma.flashcard.updateMany({
        where: { setId, id: cardId },
        data: { orderIndex: index },
      })
    )
  );

  res.json({ ok: true });
});

// Convertir un cuestionario en un set de flashcards
router.post(
  '/quizzes/:quizId/to-flashcards',
  requireAuth,
  async (req: AuthenticatedRequest, res) => {
    const quizId = String(req.params.quizId);
    const parsed = z
      .object({
        title: z.string().trim().min(1, 'El título es obligatorio.').max(200),
        description: z.string().trim().max(1000).optional().default(''),
        visibility: flashcardVisibilitySchema.default('PUBLIC'),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Datos inválidos.' });
      return;
    }

    const quiz = await prisma.quiz.findUnique({
      where: { id: quizId },
      include: {
        questions: {
          orderBy: { orderIndex: 'asc' },
          include: { options: { orderBy: { orderIndex: 'asc' } } },
        },
      },
    });

    if (!quiz) {
      res.status(404).json({ error: 'Cuestionario no encontrado.' });
      return;
    }
    if (quiz.authorId !== req.user!.userId) {
      res.status(403).json({ error: 'No eres el autor de este cuestionario.' });
      return;
    }

    const { title, description, visibility } = parsed.data;

    const flashcardSet = await prisma.flashcardSet.create({
      data: {
        title,
        description,
        visibility,
        userId: req.user!.userId,
        quizId: quiz.id,
        flashcards: {
          create: quiz.questions.map((q, idx) => {
            // Extraer la respuesta correcta
            let correctAnswer = '';
            if (q.type === 'SINGLE_CHOICE' || q.type === 'MULTIPLE_CHOICE') {
              const correct = q.options.find((o) => o.isCorrect);
              correctAnswer = correct ? correct.text : '';
            } else if (q.type === 'MATCHING') {
              correctAnswer = q.options
                .map((o) => `${o.text} ↔ ${o.matchPairText ?? ''}`)
                .join('; ');
            }

            return {
              front: q.prompt,
              back: correctAnswer,
              frontImageUrl: q.imageUrl,
              orderIndex: idx,
            };
          }),
        },
      },
      include: {
        flashcards: {
          orderBy: { orderIndex: 'asc' },
        },
      },
    });

    res.status(201).json({
      set: toFlashcardSet(flashcardSet),
      flashcards: flashcardSet.flashcards.map((fc) => ({
        id: fc.id,
        front: fc.front,
        back: fc.back,
        frontImageUrl: fc.frontImageUrl,
        backImageUrl: fc.backImageUrl,
        orderIndex: fc.orderIndex,
      })),
    });
  }
);

// Exportar tarjetas de un set a JSON
router.get('/:setId/export', requireAuth, async (req: AuthenticatedRequest, res) => {
  const setId = String(req.params.setId);

  const set = await prisma.flashcardSet.findUnique({ where: { id: setId } });
  if (!set) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  const flashcards = await prisma.flashcard.findMany({
    where: { setId },
    orderBy: { orderIndex: 'asc' },
    select: { front: true, back: true, frontImageUrl: true, backImageUrl: true, orderIndex: true },
  });

  const exportData = {
    title: set.title,
    description: set.description,
    visibility: set.visibility,
    flashcards: flashcards.map((fc) => ({
      front: fc.front,
      back: fc.back,
      frontImageUrl: fc.frontImageUrl,
      backImageUrl: fc.backImageUrl,
    })),
  };

  res.setHeader('Content-Disposition', `attachment; filename="${set.title.replace(/[^a-z0-9]/gi, '_')}_flashcards.json"`);
  res.setHeader('Content-Type', 'application/json');
  res.json(exportData);
});

// Importar tarjetas a un set desde JSON
router.post('/:setId/import', requireAuth, async (req: AuthenticatedRequest, res) => {
  const setId = String(req.params.setId);

  const set = await prisma.flashcardSet.findUnique({ where: { id: setId } });
  if (!set) {
    res.status(404).json({ error: 'Set de flashcards no encontrado.' });
    return;
  }
  if (set.userId !== req.user!.userId) {
    res.status(403).json({ error: 'No eres el dueño de este set.' });
    return;
  }

  let imported: Array<{
    front: string | null;
    back: string | null;
    frontImageUrl: string | null;
    backImageUrl: string | null;
  }>;
  try {
    imported = Array.isArray(req.body) ? req.body : req.body.flashcards;
    if (!Array.isArray(imported) || imported.length === 0) {
      throw new Error('El archivo debe contener un array de tarjetas.');
    }
  } catch {
    res.status(400).json({ error: 'Formato de archivo inválido. Se esperaba un array de tarjetas.' });
    return;
  }

  // Validar cada tarjeta
  for (const card of imported) {
    const hasFrontText = typeof card.front === 'string' && card.front.trim().length > 0;
    const hasBackText = typeof card.back === 'string' && card.back.trim().length > 0;
    if (!hasFrontText && !card.frontImageUrl) {
      res.status(400).json({ error: 'Cada tarjeta debe tener texto o imagen en el frente.' });
      return;
    }
    if (!hasBackText && !card.backImageUrl) {
      res.status(400).json({ error: 'Cada tarjeta debe tener texto o imagen en el reverso.' });
      return;
    }
  }

  // Obtener el orden máximo actual
  const maxOrder = await prisma.flashcard.aggregate({
    where: { setId },
    _max: { orderIndex: true },
  });
  let nextOrder = Number(maxOrder._max.orderIndex ?? -1) + 1;

  const created = await prisma.flashcard.createMany({
    data: imported.map((card) => ({
      setId,
      front: card.front ? card.front.trim() : '',
      back: card.back ? card.back.trim() : '',
      frontImageUrl: card.frontImageUrl ?? null,
      backImageUrl: card.backImageUrl ?? null,
      orderIndex: nextOrder++,
    })),
  });

  res.status(201).json({
    ok: true,
    imported: created.count,
    message: `Se importaron ${created.count} tarjeta(s) correctamente.`,
  });
});

export default router;
