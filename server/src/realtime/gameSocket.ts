import { randomUUID } from 'crypto';
import { Server, Socket } from 'socket.io';
import { prisma } from '../prisma';
import { AuthPayload, verifyToken } from '../middleware/auth';
import {
  AnswerSubmission,
  evaluateAnswer,
  EvaluationResult,
  orderQuestions,
  sanitizeQuestionForPlayer,
  ScoringQuestion,
} from '../utils/scoring';

export type RoomStatus = 'WAITING' | 'QUESTION' | 'LEADERBOARD' | 'FINISHED';
export type RoundStatus = 'CORRECT' | 'PARTIAL' | 'WRONG' | 'TIMEOUT';

export interface PlayerState {
  playerId: string;
  socketId: string;
  nickname: string;
  userId?: string;
  totalScore: number;
  previousScore: number;
  lastRoundScore: number;
  lastRoundStatus: RoundStatus | null;
  streak: number;
  connected: boolean;
}

export interface RoomState {
  code: string;
  sessionId: string;
  quizId: string;
  quizTitle: string;
  questionOrderMode: string;
  orderedQuestions: ScoringQuestion[];
  hostUserId: string;
  hostSocketId: string;
  status: RoomStatus;
  players: Map<string, PlayerState>;
  currentQuestionIndex: number;
  questionStartedAt: number;
  questionEndsAt: number;
  currentAnswers: Map<string, EvaluationResult>;
  questionTimer: NodeJS.Timeout | null;
  leaderboardTimer: NodeJS.Timeout | null;
  allAnsweredTimer: NodeJS.Timeout | null;
  leaderboardEndsAt: number | null;
}

export const LEADERBOARD_DURATION_MS = 4000;

export function setupGameSocket(io: Server) {
  const rooms = new Map<string, RoomState>();
  const socketIndex = new Map<
    string,
    { code: string; role: 'HOST' | 'PLAYER'; playerId?: string }
  >();

  function generateRoomCode(): string {
    for (let i = 0; i < 30; i++) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (!rooms.has(code)) return code;
    }
    return randomUUID().slice(0, 6).toUpperCase();
  }

  function clearRoomTimers(room: RoomState) {
    if (room.questionTimer) {
      clearTimeout(room.questionTimer);
      room.questionTimer = null;
    }
    if (room.leaderboardTimer) {
      clearTimeout(room.leaderboardTimer);
      room.leaderboardTimer = null;
    }
    if (room.allAnsweredTimer) {
      clearTimeout(room.allAnsweredTimer);
      room.allAnsweredTimer = null;
    }
  }

  function buildLeaderboard(room: RoomState) {
    const sorted = Array.from(room.players.values()).sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      if (b.streak !== a.streak) return b.streak - a.streak;
      return a.nickname.localeCompare(b.nickname);
    });

    return sorted.map((p, idx) => ({
      rank: idx + 1,
      playerId: p.playerId,
      nickname: p.nickname,
      previousScore: p.previousScore,
      totalScore: p.totalScore,
      lastRoundScore: p.lastRoundScore,
      lastRoundStatus: p.lastRoundStatus,
      streak: p.streak,
      connected: p.connected,
    }));
  }

  function buildLobbyPayload(room: RoomState) {
    const players = Array.from(room.players.values())
      .filter((p) => p.connected)
      .map((p) => ({
        playerId: p.playerId,
        nickname: p.nickname,
        isAuthenticated: Boolean(p.userId),
      }));

    return {
      code: room.code,
      quizId: room.quizId,
      quizTitle: room.quizTitle,
      questionOrder: room.questionOrderMode,
      totalQuestions: room.orderedQuestions.length,
      status: room.status,
      playerCount: players.length,
      players,
    };
  }

  function startQuestion(room: RoomState, index: number) {
    clearRoomTimers(room);
    const question = room.orderedQuestions[index];
    if (!question) return;

    room.status = 'QUESTION';
    room.currentQuestionIndex = index;
    room.currentAnswers.clear();
    room.leaderboardEndsAt = null;

    const now = Date.now();
    const endsAt = now + question.timeLimitSec * 1000;
    room.questionStartedAt = now;
    room.questionEndsAt = endsAt;

    const connectedCount = Array.from(room.players.values()).filter((p) => p.connected).length;

    io.to(room.code).emit('room:question_started', {
      code: room.code,
      questionIndex: index,
      totalQuestions: room.orderedQuestions.length,
      question: sanitizeQuestionForPlayer(question),
      serverNow: now,
      endsAt,
      answeredCount: 0,
      totalPlayers: connectedCount,
    });

    room.questionTimer = setTimeout(() => {
      finishQuestion(room);
    }, question.timeLimitSec * 1000 + 250);
  }

  function finishQuestion(room: RoomState) {
    if (room.status !== 'QUESTION') return;
    clearRoomTimers(room);

    const question = room.orderedQuestions[room.currentQuestionIndex];
    if (!question) return;

    for (const player of room.players.values()) {
      if (!room.currentAnswers.has(player.playerId)) {
        player.previousScore = player.totalScore;
        player.lastRoundScore = 0;
        player.lastRoundStatus = 'TIMEOUT';
        player.streak = 0;
      }
    }

    const correctOptionIds = question.options.filter((o) => o.isCorrect).map((o) => o.id);
    const correctPairs = question.options
      .filter((o) => o.matchPairText !== null)
      .map((o) => ({
        optionId: o.id,
        text: o.text,
        matchPairText: o.matchPairText ?? '',
      }));

    const leaderboard = buildLeaderboard(room);
    const isLastQuestion = room.currentQuestionIndex + 1 >= room.orderedQuestions.length;
    const now = Date.now();
    const endsAt = now + LEADERBOARD_DURATION_MS;

    room.status = 'LEADERBOARD';
    room.leaderboardEndsAt = endsAt;

    io.to(room.code).emit('room:question_leaderboard', {
      code: room.code,
      questionIndex: room.currentQuestionIndex,
      totalQuestions: room.orderedQuestions.length,
      correctOptionIds,
      correctPairs,
      leaderboard,
      durationMs: LEADERBOARD_DURATION_MS,
      serverNow: now,
      endsAt,
      isLastQuestion,
    });

    room.leaderboardTimer = setTimeout(() => {
      void advanceAfterLeaderboard(room);
    }, LEADERBOARD_DURATION_MS);
  }

  async function advanceAfterLeaderboard(room: RoomState) {
    if (room.status !== 'LEADERBOARD') return;
    clearRoomTimers(room);

    const nextIndex = room.currentQuestionIndex + 1;
    if (nextIndex < room.orderedQuestions.length) {
      startQuestion(room, nextIndex);
      return;
    }

    room.status = 'FINISHED';
    const leaderboard = buildLeaderboard(room);
    const podium = leaderboard.slice(0, 3).map((entry) => ({
      ...entry,
      medal: entry.rank === 1 ? 'GOLD' : entry.rank === 2 ? 'SILVER' : 'BRONZE',
    }));

    try {
      await prisma.gameSession.update({
        where: { id: room.sessionId },
        data: {
          status: 'FINISHED',
          resultsJson: JSON.stringify(leaderboard),
        },
      });
    } catch {
      // Non-fatal persistence failure at game end
    }

    io.to(room.code).emit('room:game_finished', {
      code: room.code,
      quizTitle: room.quizTitle,
      podium,
      leaderboard,
    });
  }

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token === 'string' && token.trim().length > 0) {
      const payload = verifyToken(token);
      if (payload) {
        (socket.data as { user?: AuthPayload }).user = payload;
      }
    }
    next();
  });

  io.on('connection', (socket: Socket) => {
    const user = (socket.data as { user?: AuthPayload }).user;

    socket.on(
      'host:create_room',
      async (payload: { quizId?: string }, ack?: (res: Record<string, unknown>) => void) => {
        if (!user) {
          ack?.({ ok: false, error: 'Debes iniciar sesión para ser Host de una partida.' });
          return;
        }

        const quizId = payload?.quizId;
        if (!quizId) {
          ack?.({ ok: false, error: 'Cuestionario inválido.' });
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
          ack?.({ ok: false, error: 'Cuestionario no encontrado.' });
          return;
        }

        if (quiz.visibility !== 'PUBLIC') {
          ack?.({ ok: false, error: 'Solo los cuestionarios públicos pueden usarse en modo Host.' });
          return;
        }

        if (quiz.questions.length === 0) {
          ack?.({ ok: false, error: 'Este cuestionario no tiene preguntas.' });
          return;
        }

        const code = generateRoomCode();
        const session = await prisma.gameSession.create({
          data: {
            code,
            quizId: quiz.id,
            hostUserId: user.userId,
            status: 'WAITING',
          },
        });

        const orderedQuestions = orderQuestions(
          quiz.questions as ScoringQuestion[],
          quiz.questionOrder
        );

        const room: RoomState = {
          code,
          sessionId: session.id,
          quizId: quiz.id,
          quizTitle: quiz.title,
          questionOrderMode: quiz.questionOrder,
          orderedQuestions,
          hostUserId: user.userId,
          hostSocketId: socket.id,
          status: 'WAITING',
          players: new Map(),
          currentQuestionIndex: 0,
          questionStartedAt: 0,
          questionEndsAt: 0,
          currentAnswers: new Map(),
          questionTimer: null,
          leaderboardTimer: null,
          allAnsweredTimer: null,
          leaderboardEndsAt: null,
        };

        rooms.set(code, room);
        socketIndex.set(socket.id, { code, role: 'HOST' });
        await socket.join(code);

        const lobby = buildLobbyPayload(room);
        ack?.({ ok: true, ...lobby });
      }
    );

    socket.on(
      'player:join_room',
      async (
        payload: { code?: string; nickname?: string },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        const rawCode = (payload?.code ?? '').trim().toUpperCase();
        if (!rawCode) {
          ack?.({ ok: false, error: 'Ingresa un código de partida válido.' });
          return;
        }

        const room = rooms.get(rawCode);
        if (!room) {
          ack?.({ ok: false, error: 'No existe ninguna partida activa con ese código.' });
          return;
        }

        if (room.status !== 'WAITING') {
          ack?.({ ok: false, error: 'La partida ya inició o ya ha terminado.' });
          return;
        }

        const requestedNick = (payload?.nickname ?? '').trim();
        const nickname = requestedNick || user?.username || '';

        if (nickname.length < 2 || nickname.length > 24) {
          ack?.({
            ok: false,
            error: 'Ingresa un apodo de entre 2 y 24 caracteres para unirte.',
          });
          return;
        }

        const nickTaken = Array.from(room.players.values()).some(
          (p) => p.connected && p.nickname.toLowerCase() === nickname.toLowerCase()
        );
        if (nickTaken) {
          ack?.({ ok: false, error: 'Ese apodo ya está en uso dentro de esta sala.' });
          return;
        }

        const playerId = randomUUID();
        const player: PlayerState = {
          playerId,
          socketId: socket.id,
          nickname,
          userId: user?.userId,
          totalScore: 0,
          previousScore: 0,
          lastRoundScore: 0,
          lastRoundStatus: null,
          streak: 0,
          connected: true,
        };

        room.players.set(playerId, player);
        socketIndex.set(socket.id, { code: room.code, role: 'PLAYER', playerId });
        await socket.join(room.code);

        const lobby = buildLobbyPayload(room);
        io.to(room.code).emit('room:lobby_updated', lobby);
        ack?.({ ok: true, playerId, nickname, ...lobby });
      }
    );

    socket.on(
      'host:start_game',
      async (payload: { code?: string }, ack?: (res: Record<string, unknown>) => void) => {
        const code = (payload?.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Sala no encontrada.' });
          return;
        }
        if (room.hostSocketId !== socket.id) {
          ack?.({ ok: false, error: 'Solo el Host puede iniciar el cuestionario.' });
          return;
        }
        if (room.status !== 'WAITING') {
          ack?.({ ok: false, error: 'La partida ya ha comenzado.' });
          return;
        }

        await prisma.gameSession.update({
          where: { id: room.sessionId },
          data: { status: 'IN_PROGRESS' },
        });

        ack?.({ ok: true });
        startQuestion(room, 0);
      }
    );

    socket.on(
      'player:submit_answer',
      (
        payload: {
          code?: string;
          questionId?: string;
          selectedOptionIds?: string[];
          matches?: Array<{ optionId: string; matchedText: string }>;
        },
        ack?: (res: Record<string, unknown>) => void
      ) => {
        const info = socketIndex.get(socket.id);
        const code = (payload?.code ?? info?.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);

        if (!room || info?.role !== 'PLAYER' || !info.playerId) {
          ack?.({ ok: false, error: 'No perteneces a esta partida.' });
          return;
        }

        if (room.status !== 'QUESTION') {
          ack?.({ ok: false, error: 'El tiempo para esta pregunta ya terminó.' });
          return;
        }

        const question = room.orderedQuestions[room.currentQuestionIndex];
        if (!question || question.id !== payload?.questionId) {
          ack?.({ ok: false, error: 'Pregunta no válida para la ronda actual.' });
          return;
        }

        const player = room.players.get(info.playerId);
        if (!player) {
          ack?.({ ok: false, error: 'Jugador no encontrado.' });
          return;
        }

        if (room.currentAnswers.has(player.playerId)) {
          ack?.({
            ok: false,
            error: 'Ya enviaste tu respuesta y no se puede cambiar.',
          });
          return;
        }

        const elapsedMs = Date.now() - room.questionStartedAt;
        const submission: AnswerSubmission = {
          selectedOptionIds: payload.selectedOptionIds,
          matches: payload.matches,
        };

        const evaluation = evaluateAnswer(question, submission, elapsedMs);
        room.currentAnswers.set(player.playerId, evaluation);

        player.previousScore = player.totalScore;
        player.totalScore += evaluation.score;
        player.lastRoundScore = evaluation.score;
        player.lastRoundStatus = evaluation.isCorrect
          ? 'CORRECT'
          : evaluation.isPartial
            ? 'PARTIAL'
            : 'WRONG';
        player.streak = evaluation.isCorrect ? player.streak + 1 : 0;

        ack?.({
          ok: true,
          evaluation,
          totalScore: player.totalScore,
          streak: player.streak,
        });

        const connectedPlayers = Array.from(room.players.values()).filter((p) => p.connected);
        const answeredCount = room.currentAnswers.size;

        io.to(room.hostSocketId).emit('room:answer_progress', {
          answeredCount,
          totalPlayers: connectedPlayers.length,
        });

        if (connectedPlayers.length > 0 && answeredCount >= connectedPlayers.length) {
          if (!room.allAnsweredTimer) {
            room.allAnsweredTimer = setTimeout(() => {
              finishQuestion(room);
            }, 650);
          }
        }
      }
    );

    socket.on(
      'host:next_question',
      (payload: { code?: string }, ack?: (res: Record<string, unknown>) => void) => {
        const code = (payload?.code ?? '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, error: 'Sala no encontrada.' });
          return;
        }
        if (room.hostSocketId !== socket.id) {
          ack?.({ ok: false, error: 'Solo el Host puede adelantar la partida.' });
          return;
        }
        if (room.status !== 'LEADERBOARD') {
          ack?.({ ok: false, error: 'Solo se puede adelantar durante la tabla de posiciones.' });
          return;
        }

        ack?.({ ok: true });
        void advanceAfterLeaderboard(room);
      }
    );

    socket.on('disconnect', () => {
      const info = socketIndex.get(socket.id);
      if (!info) return;
      socketIndex.delete(socket.id);

      const room = rooms.get(info.code);
      if (!room) return;

      if (info.role === 'HOST') {
        clearRoomTimers(room);
        if (room.status !== 'FINISHED') {
          io.to(room.code).emit('room:host_disconnected', {
            message: 'El Host cerró la sala.',
          });
        }
        rooms.delete(room.code);
        return;
      }

      if (info.role === 'PLAYER' && info.playerId) {
        const player = room.players.get(info.playerId);
        if (!player) return;

        if (room.status === 'WAITING') {
          room.players.delete(info.playerId);
          io.to(room.code).emit('room:lobby_updated', buildLobbyPayload(room));
        } else {
          player.connected = false;
        }
      }
    });
  });
}
