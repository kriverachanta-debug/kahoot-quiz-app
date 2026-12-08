import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Hourglass, Users } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { useAuth } from '../context/AuthContext';
import { createGameSocket } from '../lib/socket';
import {
  AnswerEvaluation,
  LeaderboardEntry,
  PlayerQuestion,
  PodiumEntry,
} from '../types';
import { QuestionInteractiveView } from '../components/QuestionInteractiveView';
import { LeaderboardTransitionView } from '../components/LeaderboardTransitionView';
import { WinnerPodiumView } from '../components/WinnerPodiumView';
import { AnimatedScore } from '../components/AnimatedScore';
import { playFailureSound } from '../lib/soundEffects';

type Phase = 'JOIN_FORM' | 'LOBBY' | 'QUESTION' | 'LEADERBOARD' | 'FINISHED';

interface LobbyPlayer {
  playerId: string;
  nickname: string;
  isAuthenticated: boolean;
}

export function JoinGamePage() {
  const { user } = useAuth();
  const socketRef = useRef<Socket | null>(null);
  const answeredCurrentRef = useRef(false);

  const [phase, setPhase] = useState<Phase>('JOIN_FORM');
  const [codeInput, setCodeInput] = useState('');
  const [nicknameInput, setNicknameInput] = useState('');
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  const [roomCode, setRoomCode] = useState('');
  const [quizTitle, setQuizTitle] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [myNickname, setMyNickname] = useState('');
  const [lobbyPlayers, setLobbyPlayers] = useState<LobbyPlayer[]>([]);

  const [question, setQuestion] = useState<PlayerQuestion | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [questionEndsAt, setQuestionEndsAt] = useState(0);
  const [evaluation, setEvaluation] = useState<AnswerEvaluation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [prevScore, setPrevScore] = useState(0);
  const [myScore, setMyScore] = useState(0);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbEndsAt, setLbEndsAt] = useState(0);
  const [lbDurationMs, setLbDurationMs] = useState(4000);
  const [isLastQuestion, setIsLastQuestion] = useState(false);
  const [podium, setPodium] = useState<PodiumEntry[]>([]);

  useEffect(() => {
    if (user && !nicknameInput) {
      setNicknameInput(user.username);
    }
  }, [user, nicknameInput]);

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setJoining(true);

    socketRef.current?.disconnect();
    const socket = createGameSocket();
    socketRef.current = socket;

    socket.on('room:lobby_updated', (data: { players: LobbyPlayer[]; quizTitle: string }) => {
      setLobbyPlayers(data.players);
      setQuizTitle(data.quizTitle);
    });

    socket.on(
      'room:question_started',
      (data: {
        questionIndex: number;
        totalQuestions: number;
        question: PlayerQuestion;
        serverNow: number;
        endsAt: number;
      }) => {
        const clientNow = Date.now();
        const remaining = Math.max(0, data.endsAt - data.serverNow);
        answeredCurrentRef.current = false;
        setQuestionIndex(data.questionIndex);
        setTotalQuestions(data.totalQuestions);
        setQuestion(data.question);
        setQuestionEndsAt(clientNow + remaining);
        setEvaluation(null);
        setSubmitting(false);
        setPhase('QUESTION');
      }
    );

    socket.on(
      'room:question_leaderboard',
      (data: {
        questionIndex: number;
        totalQuestions: number;
        leaderboard: LeaderboardEntry[];
        durationMs: number;
        serverNow: number;
        endsAt: number;
        isLastQuestion: boolean;
      }) => {
        if (!answeredCurrentRef.current) {
          playFailureSound();
        }
        const clientNow = Date.now();
        const remaining = Math.max(0, data.endsAt - data.serverNow);
        setQuestionIndex(data.questionIndex);
        setTotalQuestions(data.totalQuestions);
        setLeaderboard(data.leaderboard);
        setLbDurationMs(data.durationMs);
        setLbEndsAt(clientNow + remaining);
        setIsLastQuestion(data.isLastQuestion);
        setPhase('LEADERBOARD');
      }
    );

    socket.on(
      'room:game_finished',
      (data: { quizTitle: string; podium: PodiumEntry[]; leaderboard: LeaderboardEntry[] }) => {
        setQuizTitle(data.quizTitle);
        setPodium(data.podium);
        setLeaderboard(data.leaderboard);
        setPhase('FINISHED');
      }
    );

    socket.on('room:host_disconnected', (data: { message: string }) => {
      setError(data.message || 'El Host cerró la sala.');
      setPhase('JOIN_FORM');
      socket.disconnect();
    });

    socket.on('connect', () => {
      socket.emit(
        'player:join_room',
        {
          code: codeInput.trim(),
          nickname: nicknameInput.trim(),
        },
        (res: {
          ok: boolean;
          error?: string;
          playerId?: string;
          nickname?: string;
          code?: string;
          quizTitle?: string;
          players?: LobbyPlayer[];
        }) => {
          setJoining(false);
          if (!res.ok) {
            setError(res.error || 'No fue posible unirse a la sala.');
            socket.disconnect();
            return;
          }
          setPlayerId(res.playerId ?? '');
          setMyNickname(res.nickname ?? '');
          setRoomCode(res.code ?? codeInput.trim());
          setQuizTitle(res.quizTitle ?? '');
          setLobbyPlayers(res.players ?? []);
          setPhase('LOBBY');
        }
      );
    });

    socket.on('connect_error', () => {
      setJoining(false);
      setError('No se pudo conectar con el servidor en tiempo real.');
    });
  };

  const handleSubmitAnswer = useCallback(
    (payload: {
      timedOut?: boolean;
      selectedOptionIds?: string[];
      matches?: Array<{ optionId: string; matchedText: string }>;
    }) => {
      const socket = socketRef.current;
      if (!socket || !question || evaluation || submitting) return;

      if (payload.timedOut) {
        setSubmitting(true);
        return;
      }

      setSubmitting(true);
      answeredCurrentRef.current = true;
      socket.emit(
        'player:submit_answer',
        {
          code: roomCode,
          questionId: question.id,
          selectedOptionIds: payload.selectedOptionIds,
          matches: payload.matches,
        },
        (res: {
          ok: boolean;
          error?: string;
          evaluation?: AnswerEvaluation;
          totalScore?: number;
        }) => {
          setSubmitting(false);
          if (!res.ok) {
            setError(res.error || 'Error enviando respuesta.');
            return;
          }
          if (res.evaluation) {
            setEvaluation(res.evaluation);
          }
          if (typeof res.totalScore === 'number') {
            setPrevScore(myScore);
            setMyScore(res.totalScore);
          }
        }
      );
    },
    [question, evaluation, submitting, roomCode, myScore]
  );

  if (phase === 'JOIN_FORM') {
    return (
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl border border-violet-200 bg-white/90 p-7 shadow-xl shadow-violet-200/40 dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-black/40">
          <div className="mb-6 text-center">
            <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-200 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
              <Gamepad2 className="h-8 w-8" />
            </span>
            <h1 className="text-2xl font-black text-slate-900 dark:text-slate-100">Unirse a partida</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Introduce el código que te dio el Host para entrar al lobby en tiempo real.
            </p>
          </div>

          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Código de partida
              </label>
              <input
                type="text"
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Ej. 482910"
                maxLength={8}
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3.5 text-center text-2xl font-black tracking-[0.25em] text-slate-900 placeholder:text-base placeholder:tracking-normal placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Tu apodo en la sala
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={24}
                value={nicknameInput}
                onChange={(e) => setNicknameInput(e.target.value)}
                placeholder="Ej. JugadorPro"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-900 placeholder:text-slate-400 focus:border-emerald-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-emerald-500"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={joining}
              className="w-full rounded-2xl border border-emerald-400 bg-emerald-200 py-3.5 text-base font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
            >
              {joining ? 'Conectando...' : 'Entrar al Lobby'}
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link to="/" className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
              ← Volver al menú principal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'LOBBY') {
    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <div className="rounded-3xl border border-violet-200 bg-white/90 p-7 text-center shadow-xl dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-black/40">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-200">
            <Hourglass className="h-3.5 w-3.5 animate-spin" /> Sala de espera en tiempo real
          </span>
          <h1 className="mt-3 text-3xl font-black text-slate-900 dark:text-slate-100">{quizTitle}</h1>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            Conectado como <strong className="text-violet-800 dark:text-violet-300">{myNickname}</strong> · Código:{' '}
            <span className="font-mono font-black text-slate-900 dark:text-slate-100">{roomCode}</span>
          </p>

          <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/70 p-5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="mb-3 flex items-center justify-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
              <Users className="h-4 w-4 text-violet-700 dark:text-violet-400" />
              Participantes conectados ({lobbyPlayers.length})
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              {lobbyPlayers.map((p) => (
                <span
                  key={p.playerId}
                  className={`rounded-xl border px-3.5 py-2 text-sm font-bold ${
                    p.playerId === playerId
                      ? 'border-violet-400 bg-violet-200 text-slate-900 shadow-sm dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  {p.nickname}
                </span>
              ))}
            </div>
          </div>

          <p className="mt-6 text-sm font-semibold text-slate-600 dark:text-slate-400">
            Esperando a que el <strong>Host</strong> pulse iniciar cuestionario...
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'QUESTION' && question) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-8">
        <div className="flex items-center justify-between rounded-2xl border border-violet-200 bg-white/85 px-4 py-2.5 shadow-sm dark:border-slate-700 dark:bg-slate-900/85">
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {myNickname} <span className="text-xs text-slate-600 dark:text-slate-400">· Sala {roomCode}</span>
          </div>
          <div className="text-right">
            <AnimatedScore
              from={prevScore}
              to={myScore}
              durationMs={700}
              className="text-lg font-black text-amber-700 dark:text-amber-400"
            />
            <span className="ml-1 text-xs font-bold text-slate-600 dark:text-slate-400">pts</span>
          </div>
        </div>

        <QuestionInteractiveView
          question={question}
          questionIndex={questionIndex}
          totalQuestions={totalQuestions}
          endsAtMs={questionEndsAt}
          evaluation={evaluation}
          submitting={submitting}
          onSubmit={handleSubmitAnswer}
        />

        {evaluation && (
          <p className="text-center text-sm font-semibold text-slate-600 dark:text-slate-400">
            Esperando al resto de jugadores o fin del temporizador...
          </p>
        )}
      </div>
    );
  }

  if (phase === 'LEADERBOARD') {
    return (
      <div className="px-4 py-8">
        <LeaderboardTransitionView
          leaderboard={leaderboard}
          questionIndex={questionIndex}
          totalQuestions={totalQuestions}
          endsAtMs={lbEndsAt}
          durationMs={lbDurationMs}
          isLastQuestion={isLastQuestion}
          isHost={false}
          currentPlayerId={playerId}
        />
      </div>
    );
  }

  return (
    <div className="px-4 py-8">
      <WinnerPodiumView
        quizTitle={quizTitle}
        podium={podium}
        leaderboard={leaderboard}
        currentPlayerId={playerId}
      />
    </div>
  );
}
