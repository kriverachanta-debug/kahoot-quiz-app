import { useEffect, useState } from 'react';
import { ArrowRight, Flame, Trophy } from 'lucide-react';
import { LeaderboardEntry } from '../types';
import { AnimatedScore } from './AnimatedScore';

interface LeaderboardTransitionViewProps {
  leaderboard: LeaderboardEntry[];
  questionIndex: number;
  totalQuestions: number;
  endsAtMs: number;
  durationMs: number;
  isLastQuestion: boolean;
  isHost: boolean;
  currentPlayerId?: string;
  onSkipNext?: () => void;
}

export function LeaderboardTransitionView({
  leaderboard,
  questionIndex,
  totalQuestions,
  endsAtMs,
  durationMs,
  isLastQuestion,
  isHost,
  currentPlayerId,
  onSkipNext,
}: LeaderboardTransitionViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 50);
    return () => clearInterval(timer);
  }, [endsAtMs]);

  const remainingMs = Math.max(0, endsAtMs - nowMs);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / durationMs) * 100));
  const remainingSec = (remainingMs / 1000).toFixed(1);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div className="rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-xl backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/90 dark:shadow-black/40">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-200 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200">
              <Trophy className="h-6 w-6" />
            </span>
            <div>
              <h2 className="text-xl font-black text-slate-900 sm:text-2xl dark:text-slate-100">
                Clasificación hasta el momento
              </h2>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Tras pregunta {questionIndex + 1} de {totalQuestions}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-slate-800 dark:bg-violet-500/25 dark:text-violet-100">
              {isLastQuestion ? 'Podio en' : 'Siguiente en'} {remainingSec}s
            </span>
            {isHost && onSkipNext && (
              <button
                onClick={onSkipNext}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-200 px-4 py-2 text-sm font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
              >
                {isLastQuestion ? 'Ir al podio' : 'Siguiente pregunta'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* 4-second auto-advance progress bar */}
        <div className="mb-6 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className="h-full bg-gradient-to-r from-violet-400 to-amber-400 transition-all duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {leaderboard.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-600 dark:text-slate-400">
            No hay participantes registrados en la sala.
          </p>
        ) : (
          <div className="space-y-2.5">
            {leaderboard.slice(0, 10).map((entry, idx) => {
              const isMe = currentPlayerId && entry.playerId === currentPlayerId;
              const rankBadge =
                entry.rank === 1
                  ? 'bg-amber-300 text-amber-950'
                  : entry.rank === 2
                    ? 'bg-slate-200 text-slate-900 dark:bg-slate-600 dark:text-slate-100'
                    : entry.rank === 3
                      ? 'bg-orange-200 text-orange-950'
                      : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

              return (
                <div
                  key={entry.playerId}
                  style={{ animationDelay: `${idx * 65}ms` }}
                  className={`animate-row-in flex items-center justify-between gap-4 rounded-2xl border px-4 py-3 transition-all duration-500 ${
                    isMe
                      ? 'border-violet-400 bg-violet-100/90 dark:border-violet-500/60 dark:bg-violet-500/20'
                      : 'border-slate-200 bg-slate-50/90 dark:border-slate-700 dark:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-sm font-black ${rankBadge}`}
                    >
                      {entry.rank}
                    </span>
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {entry.nickname}
                        {isMe && (
                          <span className="ml-2 rounded-md bg-violet-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-violet-900 dark:bg-violet-500/30 dark:text-violet-100">
                            Tú
                          </span>
                        )}
                      </p>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {entry.streak >= 2 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-700 dark:text-amber-400">
                            <Flame className="h-3.5 w-3.5" /> Racha {entry.streak}
                          </span>
                        )}
                        {entry.lastRoundStatus === 'TIMEOUT' && (
                          <span className="text-rose-700 dark:text-rose-400">Tiempo agotado</span>
                        )}
                        {entry.lastRoundStatus === 'WRONG' && (
                          <span className="text-rose-700 dark:text-rose-400">Incorrecta</span>
                        )}
                        {entry.lastRoundStatus === 'PARTIAL' && (
                          <span className="text-amber-700 dark:text-amber-400">Parcial</span>
                        )}
                        {entry.lastRoundStatus === 'CORRECT' && (
                          <span className="text-emerald-700 dark:text-emerald-400">Correcta</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-right">
                    {entry.lastRoundScore > 0 && (
                      <span className="rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200">
                        +{entry.lastRoundScore}
                      </span>
                    )}
                    <div className="min-w-20 text-lg font-black text-slate-900 dark:text-slate-100">
                      <AnimatedScore from={entry.previousScore} to={entry.totalScore} durationMs={1100} />
                      <span className="ml-1 text-xs font-semibold text-slate-600 dark:text-slate-400">pts</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
