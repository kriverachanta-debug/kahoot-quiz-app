export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'MATCHING';
export type QuestionOrder = 'SEQUENTIAL' | 'RANDOM';
export type QuizVisibility = 'PUBLIC' | 'PRIVATE';

export interface ScoringOption {
  id: string;
  text: string;
  isCorrect: boolean;
  matchPairText: string | null;
  orderIndex: number;
}

export interface ScoringQuestion {
  id: string;
  orderIndex: number;
  type: string;
  prompt: string;
  imageUrl?: string | null;
  timeLimitSec: number;
  basePoints: number;
  options: ScoringOption[];
}

export interface AnswerSubmission {
  timedOut?: boolean;
  selectedOptionIds?: string[];
  matches?: Array<{ optionId: string; matchedText: string }>;
}

export interface EvaluationResult {
  score: number;
  ratio: number;
  isCorrect: boolean;
  isPartial: boolean;
  timedOut: boolean;
  correctOptionIds: string[];
  correctPairs: Array<{ optionId: string; text: string; matchPairText: string }>;
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function orderQuestions<T extends { orderIndex: number }>(
  questions: T[],
  mode: string
): T[] {
  const sorted = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  if (mode === 'RANDOM') {
    return shuffleArray(sorted);
  }
  return sorted;
}

export function sanitizeQuestionForPlayer(question: ScoringQuestion) {
  const sortedOptions = [...question.options].sort((a, b) => a.orderIndex - b.orderIndex);

  // Las opciones de respuesta se desordenan para el jugador en SINGLE_CHOICE y
  // MULTIPLE_CHOICE (igual que ya ocurre con las respuestas de MATCHING).
  // El servidor evalúa por optionId, por lo que el orden visual no afecta el puntaje.
  const playerOptions =
    question.type === 'MATCHING'
      ? sortedOptions
      : shuffleArray(sortedOptions);

  const base = {
    id: question.id,
    orderIndex: question.orderIndex,
    type: question.type as QuestionType,
    prompt: question.prompt,
    imageUrl: question.imageUrl ?? null,
    timeLimitSec: question.timeLimitSec,
    basePoints: question.basePoints,
    options: playerOptions.map((o) => ({
      id: o.id,
      text: o.text,
      orderIndex: o.orderIndex,
    })),
  };

  if (question.type === 'MATCHING') {
    const rightItems = sortedOptions
      .map((o) => o.matchPairText ?? '')
      .filter((t) => t.length > 0);
    return {
      ...base,
      rightOptions: shuffleArray(rightItems),
    };
  }

  return base;
}

/**
 * Evaluates a player's submission for SINGLE_CHOICE, MULTIPLE_CHOICE, or MATCHING.
 * Speed bonus grants 50% base + up to 50% speed bonus when answered accurately.
 * MULTIPLE_CHOICE and MATCHING award proportional partial credit.
 */
export function evaluateAnswer(
  question: ScoringQuestion,
  submission: AnswerSubmission,
  elapsedMs: number
): EvaluationResult {
  const correctOptionIds = question.options.filter((o) => o.isCorrect).map((o) => o.id);
  const correctPairs = question.options
    .filter((o) => o.matchPairText !== null)
    .map((o) => ({
      optionId: o.id,
      text: o.text,
      matchPairText: o.matchPairText ?? '',
    }));

  const totalMs = Math.max(1000, question.timeLimitSec * 1000);
  // Allow 800ms network grace over client timeout, otherwise treat as timed out.
  const isTimeExpired = Boolean(submission.timedOut) || elapsedMs > totalMs + 800;

  if (isTimeExpired) {
    return {
      score: 0,
      ratio: 0,
      isCorrect: false,
      isPartial: false,
      timedOut: true,
      correctOptionIds,
      correctPairs,
    };
  }

  const clampedElapsed = Math.max(0, Math.min(elapsedMs, totalMs));
  const remainingRatio = (totalMs - clampedElapsed) / totalMs;
  const speedMultiplier = 0.5 + 0.5 * remainingRatio;

  let ratio = 0;

  if (question.type === 'SINGLE_CHOICE') {
    const uniqueSelected = Array.from(new Set(submission.selectedOptionIds ?? []));
    if (uniqueSelected.length === 1 && correctOptionIds.includes(uniqueSelected[0])) {
      ratio = 1;
    }
  } else if (question.type === 'MULTIPLE_CHOICE') {
    const validIds = new Set(question.options.map((o) => o.id));
    const uniqueSelected = Array.from(new Set(submission.selectedOptionIds ?? [])).filter((id) =>
      validIds.has(id)
    );
    const correctSet = new Set(correctOptionIds);
    const totalCorrect = correctSet.size;

    if (totalCorrect > 0 && uniqueSelected.length > 0) {
      let hits = 0;
      let mistakes = 0;
      for (const id of uniqueSelected) {
        if (correctSet.has(id)) hits++;
        else mistakes++;
      }
      ratio = Math.max(0, (hits - mistakes) / totalCorrect);
    }
  } else if (question.type === 'MATCHING') {
    const optionMap = new Map(question.options.map((o) => [o.id, o]));
    const seenOptionIds = new Set<string>();
    const totalPairs = question.options.length;
    let hits = 0;

    for (const pair of submission.matches ?? []) {
      if (seenOptionIds.has(pair.optionId)) continue;
      seenOptionIds.add(pair.optionId);
      const opt = optionMap.get(pair.optionId);
      if (opt && opt.matchPairText !== null && opt.matchPairText === pair.matchedText) {
        hits++;
      }
    }

    if (totalPairs > 0) {
      ratio = hits / totalPairs;
    }
  }

  const score = ratio > 0 ? Math.round(ratio * question.basePoints * speedMultiplier) : 0;

  return {
    score,
    ratio,
    isCorrect: ratio === 1,
    isPartial: ratio > 0 && ratio < 1,
    timedOut: false,
    correctOptionIds,
    correctPairs,
  };
}
