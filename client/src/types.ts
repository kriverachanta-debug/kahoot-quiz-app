export type QuestionType = 'SINGLE_CHOICE' | 'MULTIPLE_CHOICE' | 'MATCHING';
export type QuestionOrder = 'SEQUENTIAL' | 'RANDOM';
export type QuizVisibility = 'PUBLIC' | 'PRIVATE';

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt?: string;
}

export interface QuizSummary {
  id: string;
  title: string;
  description: string;
  visibility: QuizVisibility;
  questionOrder: QuestionOrder;
  coverImageUrl: string | null;
  tags: string[];
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
  author: { id: string; username: string };
  _count: { questions: number };
}

export interface EditableOption {
  text: string;
  isCorrect: boolean;
  matchPairText: string;
}

export interface EditableQuestion {
  type: QuestionType;
  prompt: string;
  imageUrl: string | null;
  timeLimitSec: number;
  basePoints: number;
  options: EditableOption[];
}

export interface QuizDetail {
  id: string;
  title: string;
  description: string;
  visibility: QuizVisibility;
  questionOrder: QuestionOrder;
  coverImageUrl: string | null;
  tags: string[];
  authorId: string;
  questions: Array<{
    id: string;
    orderIndex: number;
    type: QuestionType;
    prompt: string;
    imageUrl: string | null;
    timeLimitSec: number;
    basePoints: number;
    options: Array<{
      id: string;
      text: string;
      isCorrect: boolean;
      matchPairText: string | null;
      orderIndex: number;
    }>;
  }>;
}

export interface PlayerQuestion {
  id: string;
  orderIndex: number;
  type: QuestionType;
  prompt: string;
  imageUrl?: string | null;
  timeLimitSec: number;
  basePoints: number;
  options: Array<{
    id: string;
    text: string;
    orderIndex: number;
  }>;
  rightOptions?: string[];
}

export interface AnswerEvaluation {
  score: number;
  ratio: number;
  isCorrect: boolean;
  isPartial: boolean;
  timedOut: boolean;
  correctOptionIds: string[];
  correctPairs: Array<{ optionId: string; text: string; matchPairText: string }>;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  nickname: string;
  previousScore: number;
  totalScore: number;
  lastRoundScore: number;
  lastRoundStatus: 'CORRECT' | 'PARTIAL' | 'WRONG' | 'TIMEOUT' | null;
  streak: number;
  connected: boolean;
}

export interface PodiumEntry extends LeaderboardEntry {
  medal: 'GOLD' | 'SILVER' | 'BRONZE';
}

export type FolderVisibility = 'PUBLIC' | 'PRIVATE';

export interface FolderSummary {
  id: string;
  title: string;
  visibility: FolderVisibility;
  userId: string;
  quizCount: number;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; username: string };
  isOwner?: boolean;
}

export interface FolderQuizItem {
  id: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  visibility: QuizVisibility;
  questionCount: number;
  author: { id: string; username: string };
  orderIndex: number;
}

export interface FolderDetail {
  folder: FolderSummary & { isOwner: boolean };
  quizzes: FolderQuizItem[];
}

/* ==================== Flashcards ==================== */

export type FlashcardVisibility = 'PUBLIC' | 'PRIVATE';

export interface Flashcard {
  id: string;
  front: string | null;
  back: string | null;
  frontImageUrl: string | null;
  backImageUrl: string | null;
  orderIndex: number;
}

export interface FlashcardSetSummary {
  id: string;
  title: string;
  description: string;
  visibility: FlashcardVisibility;
  userId: string;
  cardCount: number;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; username: string };
  isOwner?: boolean;
}

export interface FlashcardSetDetail {
  set: FlashcardSetSummary & { isOwner: boolean };
  flashcards: Flashcard[];
}

export interface CreateFlashcardSetInput {
  title: string;
  description?: string;
  visibility?: FlashcardVisibility;
}

export interface UpdateFlashcardSetInput {
  title?: string;
  description?: string;
  visibility?: FlashcardVisibility;
}

export interface CreateFlashcardInput {
  front: string | null;
  back: string | null;
  frontImageUrl: string | null;
  backImageUrl: string | null;
}

export interface UpdateFlashcardInput {
  front?: string | null;
  back?: string | null;
  frontImageUrl?: string | null;
  backImageUrl?: string | null;
}

export interface ReorderFlashcardsInput {
  cardIds: string[];
}

export interface QuizToFlashcardsInput {
  title: string;
  description?: string;
  visibility?: FlashcardVisibility;
}
