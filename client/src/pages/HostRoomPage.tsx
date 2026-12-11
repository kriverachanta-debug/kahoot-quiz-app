import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Check, Clock, Copy, Home, Play, Radio, Users } from 'lucide-react';
import { Socket } from 'socket.io-client';
import { createGameSocket } from '../lib/socket';
import { LeaderboardEntry, PlayerQuestion, PodiumEntry } from '../types';
import { LeaderboardTransitionView } from '../components/LeaderboardTransitionView';
import { WinnerPodiumView } from '../components/WinnerPodiumView';
import { getTickIntervalMs, playClockTick } from '../lib/soundEffects';

type HostPhase = 'CONNECTING' | 'LOBBY' | 'QUESTION' | 'LEADERBOARD' | 'FINISHED' | 'ERROR';

interface LobbyPlayer {
  playerId: string;
  nickname: string;
  isAuthenticated: boolean;
}

export function HostRoomPage() {
  const { quizId } = useParams();
  const socketRef = useRef<Socket | null>(null);

  const [phase, setPhase] = useState<HostPhase>('CONNECTING');
  const [error, setError] = useState('');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [quizTitle, setQuizTitle] = useState('');
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [players, setPlayers] = useState<LobbyPlayer[]>([]);

  const [question, setQuestion] = useState<PlayerQuestion | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [endsAtMs, setEndsAtMs] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [answeredCount, setAnsweredCount] = useState(0);
  const [totalPlayers, setTotalPlayers] = useState(0);

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbEndsAt, setLbEndsAt] = useState(0);
  const [lbDurationMs, setLbDurationMs] = useState(4000);
  const [isLastQuestion, setIsLastQuestion] = useState(false);
  const [podium, setPodium] = useState<PodiumEntry[]>([]);

  useEffect(() => {
    if (!quizId) return;
    let active = true;

    const socket = createGameSocket();
    socketRef.current = socket;

    socket.on('room:lobby_updated', (data: { players: LobbyPlayer[] }) => {
      if (!active) return;
      setPlayers(data.players);
    });

    socket.on(
      'room:question_started',
      (data: {
        questionIndex: number;
        totalQuestions: number;
        question: PlayerQuestion;
        serverNow: number;
        endsAt: number;
        answeredCount: number;
        totalPlayers: number;
      }) => {
        if (!active) return;
        const clientNow = Date.now();
        const remaining = Math.max(0, data.endsAt - data.serverNow);
        setQuestionIndex(data.questionIndex);
        setTotalQuestions(data.totalQuestions);
        setQuestion(data.question);
        setEndsAtMs(clientNow + remaining);
        setAnsweredCount(data.answeredCount);
        setTotalPlayers(data.totalPlayers);
        setPhase('QUESTION');
      }
    );

    socket.on(
      'room:answer_progress',
      (data: { answeredCount: number; totalPlayers: number }) => {
        if (!active) return;
        setAnsweredCount(data.answeredCount);
        setTotalPlayers(data.totalPlayers);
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
        if (!active) return;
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
        if (!active) return;
        setQuizTitle(data.quizTitle);
        setPodium(data.podium);
        setLeaderboard(data.leaderboard);
        setPhase('FINISHED');
      }
    );

    socket.on('connect', () => {
      if (!active) return;
      socket.emit(
        'host:create_room',
        { quizId },
        (res: {
          ok: boolean;
          error?: string;
          code?: string;
          quizTitle?: string;
          totalQuestions?: number;
          players?: LobbyPlayer[];
        }) => {
          if (!active) return;
          if (!res.ok) {
            setError(res.error || 'No se pudo crear la sala Host.');
            setPhase('ERROR');
            return;
          }
          setCode(res.code ?? '');
          setQuizTitle(res.quizTitle ?? '');
          setTotalQuestions(res.totalQuestions ?? 0);
          setPlayers(res.players ?? []);
          setPhase('LOBBY');
        }
      );
    });

    socket.on('connect_error', () => {
      if (!active) return;
      setError('No se pudo conectar con el servidor WebSocket.');
      setPhase('ERROR');
    });

    return () => {
      active = false;
      socket.disconnect();
    };
  }, [quizId]);

  useEffect(() => {
    if (phase !== 'QUESTION') return;
    const interval = setInterval(() => setNowMs(Date.now()), 100);
    return () => clearInterval(interval);
  }, [phase]);

  // Accelerating clock tick-tock on Host projection during active question
  useEffect(() => {
    if (phase !== 'QUESTION' || !question) return;
    let stopped = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let isTac = false;
    const totalDurationMs = Math.max(1000, question.timeLimitSec * 1000);

    const scheduleTick = () => {
      if (stopped) return;
      const remaining = endsAtMs - Date.now();
      if (remaining <= 0) return;

      const urgency = Math.max(0, Math.min(1, 1 - remaining / totalDurationMs));
      playClockTick(isTac, urgency);
      isTac = !isTac;
      timeoutId = setTimeout(scheduleTick, getTickIntervalMs(remaining));
    };

    timeoutId = setTimeout(scheduleTick, 120);
    return () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [phase, question, endsAtMs]);

  const handleCopyCode = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleStartGame = () => {
    socketRef.current?.emit('host:start_game', { code }, (res: { ok: boolean; error?: string }) => {
      if (!res.ok) {
        setError(res.error || 'No se pudo iniciar la partida.');
      }
    });
  };

  const handleSkipLeaderboard = () => {
    socketRef.current?.emit('host:next_question', { code });
  };

  if (phase === 'CONNECTING') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Creando sala Host en tiempo real...
      </div>
    );
  }

  if (phase === 'ERROR') {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-5 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          <Home className="h-4 w-4" /> Volver al inicio
        </Link>
      </div>
    );
  }

  if (phase === 'LOBBY') {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-100/80 via-white to-rose-100/70 p-8 text-center shadow-xl dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 dark:shadow-black/40">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-200 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-violet-950 dark:bg-violet-500/25 dark:text-violet-100">
            <Radio className="h-3.5 w-3.5" /> Sala de espera · Host
          </span>
          <h1 className="mt-2 text-2xl font-black text-slate-900 sm:text-3xl dark:text-slate-100">{quizTitle}</h1>
          <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
            {totalQuestions} {totalQuestions === 1 ? 'pregunta' : 'preguntas'} · Los jugadores
            pueden entrar desde <strong>Unirse a partida</strong>
          </p>

          <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-violet-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Código de partida
            </span>
            <div className="mt-2 flex items-center justify-center gap-3">
              <span className="font-mono text-4xl font-black tracking-[0.25em] text-emerald-700 sm:text-5xl dark:text-emerald-400">
                {code}
              </span>
              <button
                onClick={handleCopyCode}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                title="Copiar código"
              >
                {copied ? <Check className="h-5 w-5 text-emerald-700 dark:text-emerald-400" /> : <Copy className="h-5 w-5" />}
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-violet-200 bg-white/80 p-5 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="mb-3 flex items-center justify-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300">
              <Users className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              Jugadores en el lobby ({players.length})
            </div>

            {players.length === 0 ? (
              <p className="py-3 text-sm text-slate-500 dark:text-slate-400">
                Esperando a que los participantes ingresen el código...
              </p>
            ) : (
              <div className="flex flex-wrap justify-center gap-2.5">
                {players.map((p) => (
                  <span
                    key={p.playerId}
                    className="animate-row-in rounded-xl border border-violet-200 bg-violet-100 px-4 py-2 text-sm font-bold text-slate-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100"
                  >
                    {p.nickname}
                  </span>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="mt-4 text-xs font-semibold text-rose-800 dark:text-rose-300">{error}</p>
          )}

          <div className="mt-7 flex justify-center">
            <button
              onClick={handleStartGame}
              className="inline-flex items-center gap-2.5 rounded-2xl border border-emerald-400 bg-emerald-200 px-8 py-4 text-base font-black text-slate-900 shadow-md transition hover:scale-[1.02] hover:bg-emerald-300 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
            >
              <Play className="h-5 w-5 fill-current text-emerald-900 dark:text-emerald-300" />
              Iniciar cuestionario
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'QUESTION' && question) {
    const remainingSec = Math.max(0, Math.ceil((endsAtMs - nowMs) / 1000));
    const totalMs = Math.max(1000, question.timeLimitSec * 1000);
    const pct = Math.max(0, Math.min(100, ((endsAtMs - nowMs) / totalMs) * 100));

    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
        <div className="rounded-2xl border border-violet-200 bg-white/85 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/85">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-violet-100 px-3 py-1 text-xs font-black text-violet-950 dark:bg-violet-500/25 dark:text-violet-100">
                Pregunta {questionIndex + 1} / {totalQuestions}
              </span>
              <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Respuestas: {answeredCount} / {totalPlayers}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-4 py-1 text-sm font-black text-slate-900 dark:bg-sky-500/20 dark:text-sky-100">
              <Clock className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
              {remainingSec}s
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-violet-400 transition-all duration-100"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-white to-violet-50 p-8 text-center shadow-md dark:border-slate-700 dark:from-slate-900 dark:to-slate-800">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Vista de Host · Sala {code}
          </p>
          <h2 className="text-base font-black leading-snug text-slate-900 sm:text-xl md:text-3xl dark:text-slate-100">{question.prompt}</h2>
          {question.imageUrl && (
            <img
              src={question.imageUrl}
              alt={question.prompt}
              className="mx-auto mt-5 max-h-72 w-auto max-w-full rounded-2xl border border-violet-200 object-contain shadow-sm dark:border-slate-600"
            />
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {question.options.map((opt, idx) => (
            <div
              key={opt.id}
              className="flex items-center gap-3 rounded-2xl border border-violet-200 bg-white/90 p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900/90"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-xs font-black text-violet-950 dark:bg-violet-500/25 dark:text-violet-100">
                {idx + 1}
              </span>
              <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{opt.text}</span>
            </div>
          ))}
        </div>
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
          isHost={true}
          onSkipNext={handleSkipLeaderboard}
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
      />
    </div>
  );
}
