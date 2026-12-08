import { describe, expect, it } from 'vitest';
import {
  evaluateAnswer,
  orderQuestions,
  sanitizeQuestionForPlayer,
  ScoringQuestion,
} from './scoring';

const singleQ: ScoringQuestion = {
  id: 'q1',
  orderIndex: 0,
  type: 'SINGLE_CHOICE',
  prompt: 'Capital de Francia',
  timeLimitSec: 20,
  basePoints: 1000,
  options: [
    { id: 'o1', text: 'Madrid', isCorrect: false, matchPairText: null, orderIndex: 0 },
    { id: 'o2', text: 'París', isCorrect: true, matchPairText: null, orderIndex: 1 },
  ],
};

const multiQ: ScoringQuestion = {
  id: 'q2',
  orderIndex: 1,
  type: 'MULTIPLE_CHOICE',
  prompt: 'Números primos',
  timeLimitSec: 20,
  basePoints: 1000,
  options: [
    { id: 'm1', text: '2', isCorrect: true, matchPairText: null, orderIndex: 0 },
    { id: 'm2', text: '3', isCorrect: true, matchPairText: null, orderIndex: 1 },
    { id: 'm3', text: '4', isCorrect: false, matchPairText: null, orderIndex: 2 },
    { id: 'm4', text: '6', isCorrect: false, matchPairText: null, orderIndex: 3 },
  ],
};

const matchQ: ScoringQuestion = {
  id: 'q3',
  orderIndex: 2,
  type: 'MATCHING',
  prompt: 'Idioma por país',
  timeLimitSec: 20,
  basePoints: 1000,
  options: [
    { id: 'p1', text: 'Japón', isCorrect: true, matchPairText: 'Japonés', orderIndex: 0 },
    { id: 'p2', text: 'Brasil', isCorrect: true, matchPairText: 'Portugués', orderIndex: 1 },
    { id: 'p3', text: 'Italia', isCorrect: true, matchPairText: 'Italiano', orderIndex: 2 },
    { id: 'p4', text: 'Alemania', isCorrect: true, matchPairText: 'Alemán', orderIndex: 3 },
  ],
};

describe('scoring utilities', () => {
  it('rewards faster correct answers with higher score on SINGLE_CHOICE', () => {
    const fast = evaluateAnswer(singleQ, { selectedOptionIds: ['o2'] }, 1000);
    const slow = evaluateAnswer(singleQ, { selectedOptionIds: ['o2'] }, 18000);
    expect(fast.isCorrect).toBe(true);
    expect(slow.isCorrect).toBe(true);
    expect(fast.score).toBeGreaterThan(slow.score);
    expect(fast.score).toBe(975);
    expect(slow.score).toBe(550);
  });

  it('awards 0 points when wrong or when timer expires', () => {
    const wrong = evaluateAnswer(singleQ, { selectedOptionIds: ['o1'] }, 1500);
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.score).toBe(0);

    const timedOut = evaluateAnswer(singleQ, { timedOut: true }, 20000);
    expect(timedOut.timedOut).toBe(true);
    expect(timedOut.isCorrect).toBe(false);
    expect(timedOut.score).toBe(0);

    const late = evaluateAnswer(singleQ, { selectedOptionIds: ['o2'] }, 25000);
    expect(late.timedOut).toBe(true);
    expect(late.score).toBe(0);
  });

  it('computes proportional partial score and penalizes wrong picks on MULTIPLE_CHOICE', () => {
    const partial = evaluateAnswer(multiQ, { selectedOptionIds: ['m1'] }, 0);
    expect(partial.isCorrect).toBe(false);
    expect(partial.isPartial).toBe(true);
    expect(partial.ratio).toBe(0.5);
    expect(partial.score).toBe(500);

    const canceled = evaluateAnswer(multiQ, { selectedOptionIds: ['m1', 'm3'] }, 0);
    expect(canceled.ratio).toBe(0);
    expect(canceled.score).toBe(0);

    const full = evaluateAnswer(multiQ, { selectedOptionIds: ['m1', 'm2'] }, 0);
    expect(full.isCorrect).toBe(true);
    expect(full.score).toBe(1000);
  });

  it('computes proportional partial score on MATCHING', () => {
    const half = evaluateAnswer(
      matchQ,
      {
        matches: [
          { optionId: 'p1', matchedText: 'Japonés' },
          { optionId: 'p2', matchedText: 'Italiano' },
          { optionId: 'p3', matchedText: 'Portugués' },
          { optionId: 'p4', matchedText: 'Alemán' },
        ],
      },
      0
    );
    expect(half.isPartial).toBe(true);
    expect(half.ratio).toBe(0.5);
    expect(half.score).toBe(500);

    const none = evaluateAnswer(
      matchQ,
      {
        matches: [{ optionId: 'p1', matchedText: 'Alemán' }],
      },
      0
    );
    expect(none.score).toBe(0);
    expect(none.isPartial).toBe(false);
  });

  it('orders questions sequentially or randomly without losing items', () => {
    const list = [matchQ, singleQ, multiQ];
    const seq = orderQuestions(list, 'SEQUENTIAL');
    expect(seq.map((q) => q.id)).toEqual(['q1', 'q2', 'q3']);

    const rnd = orderQuestions(list, 'RANDOM');
    expect(rnd.map((q) => q.id).sort()).toEqual(['q1', 'q2', 'q3']);
  });

  it('sanitizes answer keys before sending questions to players', () => {
    const sanitizedSingle = sanitizeQuestionForPlayer(singleQ) as Record<string, unknown>;
    const opts = sanitizedSingle.options as Array<Record<string, unknown>>;
    expect(opts[0].isCorrect).toBeUndefined();

    const sanitizedMatch = sanitizeQuestionForPlayer(matchQ) as Record<string, unknown>;
    expect(Array.isArray(sanitizedMatch.rightOptions)).toBe(true);
    expect((sanitizedMatch.rightOptions as string[]).sort()).toEqual([
      'Alemán',
      'Italiano',
      'Japonés',
      'Portugués',
    ]);
  });
});
