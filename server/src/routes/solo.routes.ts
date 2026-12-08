import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { AuthenticatedRequest, optionalAuth, requireAuth } from '../middleware/auth';
import {
  evaluateAnswer,
  orderQuestions,
  sanitizeQuestionForPlayer,
  ScoringQuestion,
} from '../utils/scoring';

const router = Router();

interface StoredSoloAnswer {
  questionId: string;
  prompt: string;
  type: string;
  score: number;
  ratio: number;
  isCorrect: boolean;
  isPartial: boolean;
  timedOut: boolean;
}

const startSoloSchema = z.object({
  quizId: z.string().min(1),
});

const answerSoloSchema = z.object({
  questionId: z.string().min(1),
  timedOut: z.boolean().optional(),
  selectedOptionIds: z.array(z.string()).optional(),
  matches: z
    .array(
      z.object({
        optionId: z.string(),
        matchedText: z.string(),
      })
    )
    .optional(),
});

router.get('/history', requireAuth, async (req: AuthenticatedRequest, res) => {
  const attempts = await prisma.soloAttempt.findMany({
    where: { userId: req.user!.userId, completedAt: { not: null } },
    orderBy: { completedAt: 'desc' },
    take: 20,
    include: {
      quiz: { select: { id: true, title: true } },
    },
  });

  res.json({ attempts });
});

router.post('/start', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const parsed = startSoloSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'quizId inválido.' });
    return;
  }

  const quiz = await prisma.quiz.findUnique({
    where: { id: parsed.data.quizId },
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

  const isAuthor = req.user?.userId === quiz.authorId;
  if (quiz.visibility !== 'PUBLIC' && !isAuthor) {
    res.status(403).json({ error: 'Solo el creador puede jugar este cuestionario privado.' });
    return;
  }

  if (quiz.questions.length === 0) {
    res.status(400).json({ error: 'Este cuestionario no tiene preguntas.' });
    return;
  }

  const ordered = orderQuestions(quiz.questions, quiz.questionOrder);
  const now = new Date();

  const attempt = await prisma.soloAttempt.create({
    data: {
      quizId: quiz.id,
      userId: req.user?.userId ?? null,
      questionOrderIds: JSON.stringify(ordered.map((q) => q.id)),
      currentIndex: 0,
      currentStartedAt: now,
      answersJson: '{}',
      totalQuestions: ordered.length,
    },
  });

  res.status(201).json({
    attemptId: attempt.id,
    quiz: {
      id: quiz.id,
      title: quiz.title,
      description: quiz.description,
      questionOrder: quiz.questionOrder,
    },
    totalQuestions: ordered.length,
    currentIndex: 0,
    question: sanitizeQuestionForPlayer(ordered[0] as ScoringQuestion),
    serverStartedAt: now.getTime(),
  });
});

router.post('/:attemptId/answer', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const attemptId = String(req.params.attemptId);
  const parsed = answerSoloSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Respuesta inválida.' });
    return;
  }

  const attempt = await prisma.soloAttempt.findUnique({
    where: { id: attemptId },
    include: {
      quiz: {
        include: {
          questions: { include: { options: { orderBy: { orderIndex: 'asc' } } } },
        },
      },
    },
  });

  if (!attempt) {
    res.status(404).json({ error: 'Partida solitaria no encontrada.' });
    return;
  }

  if (attempt.userId && attempt.userId !== req.user?.userId) {
    res.status(403).json({ error: 'No tienes acceso a esta partida.' });
    return;
  }

  if (attempt.completedAt) {
    res.status(409).json({ error: 'Esta partida ya finalizó.' });
    return;
  }

  const orderIds = JSON.parse(attempt.questionOrderIds) as string[];
  const expectedQuestionId = orderIds[attempt.currentIndex];
  const { questionId, timedOut, selectedOptionIds, matches } = parsed.data;

  if (questionId !== expectedQuestionId) {
    res.status(400).json({ error: 'La pregunta no coincide con el progreso actual.' });
    return;
  }

  const answersMap = JSON.parse(attempt.answersJson) as Record<string, StoredSoloAnswer>;
  if (answersMap[questionId]) {
    res.status(409).json({
      error: 'Ya respondiste esta pregunta y no es posible cambiar la respuesta.',
    });
    return;
  }

  const question = attempt.quiz.questions.find((q) => q.id === questionId);
  if (!question) {
    res.status(404).json({ error: 'Pregunta no encontrada.' });
    return;
  }

  const startedAtMs = attempt.currentStartedAt ? attempt.currentStartedAt.getTime() : Date.now();
  const elapsedMs = Date.now() - startedAtMs;

  const evaluation = evaluateAnswer(
    question as ScoringQuestion,
    { timedOut, selectedOptionIds, matches },
    elapsedMs
  );

  answersMap[questionId] = {
    questionId,
    prompt: question.prompt,
    type: question.type,
    score: evaluation.score,
    ratio: evaluation.ratio,
    isCorrect: evaluation.isCorrect,
    isPartial: evaluation.isPartial,
    timedOut: evaluation.timedOut,
  };

  const newTotalScore = attempt.totalScore + evaluation.score;
  const newCorrectCount = attempt.correctCount + (evaluation.isCorrect ? 1 : 0);
  const isLastQuestion = attempt.currentIndex + 1 >= orderIds.length;

  await prisma.soloAttempt.update({
    where: { id: attempt.id },
    data: {
      answersJson: JSON.stringify(answersMap),
      totalScore: newTotalScore,
      correctCount: newCorrectCount,
      ...(isLastQuestion ? { completedAt: new Date() } : {}),
    },
  });

  res.json({
    evaluation,
    totalScore: newTotalScore,
    correctCount: newCorrectCount,
    isLastQuestion,
  });
});

router.post('/:attemptId/next', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const attemptId = String(req.params.attemptId);
  const attempt = await prisma.soloAttempt.findUnique({
    where: { id: attemptId },
    include: {
      quiz: {
        include: {
          questions: { include: { options: { orderBy: { orderIndex: 'asc' } } } },
        },
      },
    },
  });

  if (!attempt) {
    res.status(404).json({ error: 'Partida solitaria no encontrada.' });
    return;
  }

  if (attempt.userId && attempt.userId !== req.user?.userId) {
    res.status(403).json({ error: 'No tienes acceso a esta partida.' });
    return;
  }

  const orderIds = JSON.parse(attempt.questionOrderIds) as string[];
  const currentQuestionId = orderIds[attempt.currentIndex];
  const answersMap = JSON.parse(attempt.answersJson) as Record<string, StoredSoloAnswer>;

  if (!answersMap[currentQuestionId]) {
    res.status(400).json({ error: 'Debes responder o esperar el tiempo antes de avanzar.' });
    return;
  }

  const nextIndex = attempt.currentIndex + 1;
  if (nextIndex >= orderIds.length) {
    const completed = attempt.completedAt
      ? attempt
      : await prisma.soloAttempt.update({
          where: { id: attempt.id },
          data: { completedAt: new Date() },
        });

    res.json({
      finished: true,
      summary: {
        attemptId: completed.id,
        quizTitle: attempt.quiz.title,
        totalScore: completed.totalScore,
        correctCount: completed.correctCount,
        totalQuestions: completed.totalQuestions,
        completedAt: completed.completedAt,
        breakdown: orderIds.map((id) => answersMap[id]).filter(Boolean),
      },
    });
    return;
  }

  const nextQuestionId = orderIds[nextIndex];
  const nextQuestion = attempt.quiz.questions.find((q) => q.id === nextQuestionId);
  if (!nextQuestion) {
    res.status(404).json({ error: 'Siguiente pregunta no encontrada.' });
    return;
  }

  const now = new Date();
  await prisma.soloAttempt.update({
    where: { id: attempt.id },
    data: {
      currentIndex: nextIndex,
      currentStartedAt: now,
    },
  });

  res.json({
    finished: false,
    currentIndex: nextIndex,
    totalQuestions: orderIds.length,
    question: sanitizeQuestionForPlayer(nextQuestion as ScoringQuestion),
    serverStartedAt: now.getTime(),
  });
});

router.get('/:attemptId/summary', optionalAuth, async (req: AuthenticatedRequest, res) => {
  const attemptId = String(req.params.attemptId);
  const attempt = await prisma.soloAttempt.findUnique({
    where: { id: attemptId },
    include: { quiz: { select: { id: true, title: true, description: true } } },
  });

  if (!attempt) {
    res.status(404).json({ error: 'Partida solitaria no encontrada.' });
    return;
  }

  if (attempt.userId && attempt.userId !== req.user?.userId) {
    res.status(403).json({ error: 'No tienes acceso a esta partida.' });
    return;
  }

  const orderIds = JSON.parse(attempt.questionOrderIds) as string[];
  const answersMap = JSON.parse(attempt.answersJson) as Record<string, StoredSoloAnswer>;

  res.json({
    attemptId: attempt.id,
    quizId: attempt.quiz.id,
    quizTitle: attempt.quiz.title,
    totalScore: attempt.totalScore,
    correctCount: attempt.correctCount,
    totalQuestions: attempt.totalQuestions,
    completedAt: attempt.completedAt,
    breakdown: orderIds.map((id) => answersMap[id]).filter(Boolean),
  });
});

export default router;
