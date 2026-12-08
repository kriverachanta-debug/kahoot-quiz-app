import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Award, Home, Medal, Sparkles } from 'lucide-react';
import { LeaderboardEntry, PodiumEntry } from '../types';
import { AnimatedScore } from './AnimatedScore';
import { playPodiumFanfare } from '../lib/soundEffects';

interface WinnerPodiumViewProps {
  quizTitle: string;
  podium: PodiumEntry[];
  leaderboard: LeaderboardEntry[];
  currentPlayerId?: string;
}

const CONFETTI_COLORS = [
  'bg-amber-400',
  'bg-violet-400',
  'bg-emerald-400',
  'bg-sky-400',
  'bg-rose-400',
];

export function WinnerPodiumView({
  quizTitle,
  podium,
  leaderboard,
  currentPlayerId,
}: WinnerPodiumViewProps) {
  const first = podium.find((p) => p.rank === 1);
  const second = podium.find((p) => p.rank === 2);
  const third = podium.find((p) => p.rank === 3);

  useEffect(() => {
    playPodiumFanfare();
  }, []);

  return (
    <div className="relative mx-auto w-full max-w-4xl space-y-8 overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-b from-amber-50 via-white to-rose-50 p-6 shadow-xl sm:p-10 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 dark:shadow-black/40">
      {/* Subtle animated confetti particles */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <span
            key={i}
            className={`animate-confetti absolute top-0 h-2.5 w-2.5 rounded-sm ${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`}
            style={{
              left: `${(i * 5.5 + 3) % 96}%`,
              animationDelay: `${(i * 0.23) % 2.4}s`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-200 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-950 dark:bg-amber-500/25 dark:text-amber-100">
          <Sparkles className="h-3.5 w-3.5" /> Podio Final
        </span>
        <h1 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl dark:text-slate-100">{quizTitle}</h1>
      </div>

      {/* Animated 2nd - 1st - 3rd Podium */}
      {podium.length > 0 && (
        <div className="relative z-10 mx-auto grid max-w-2xl grid-cols-3 items-end gap-3 pt-6 sm:gap-5">
          {/* 2nd Place - Silver */}
          <div className="flex flex-col items-center">
            {second ? (
              <div className="animate-podium-2 flex w-full flex-col items-center">
                <div className="animate-medal mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-slate-100 to-slate-300 text-2xl shadow-md">
                  🥈
                </div>
                <p className="mb-1 max-w-full truncate text-center text-sm font-extrabold text-slate-900 sm:text-base dark:text-slate-100">
                  {second.nickname}
                </p>
                <p className="mb-3 text-xs font-bold text-slate-700 dark:text-slate-300">
                  <AnimatedScore from={0} to={second.totalScore} durationMs={1300} /> pts
                </p>
                <div className="flex h-28 w-full flex-col items-center justify-center rounded-t-2xl border border-slate-300 bg-gradient-to-b from-slate-200 to-slate-100 shadow-inner dark:border-slate-600 dark:from-slate-600/60 dark:to-slate-700/60">
                  <Medal className="h-6 w-6 text-slate-700 dark:text-slate-200" />
                  <span className="text-xl font-black text-slate-800 dark:text-slate-100">2° Plata</span>
                </div>
              </div>
            ) : (
              <div className="h-28 w-full rounded-t-2xl border border-slate-200 bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800/50" />
            )}
          </div>

          {/* 1st Place - Gold */}
          <div className="flex flex-col items-center">
            {first && (
              <div className="animate-podium-1 flex w-full flex-col items-center">
                <div className="animate-medal mb-2 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-amber-200 via-yellow-300 to-amber-400 text-3xl shadow-lg ring-4 ring-amber-200">
                  🥇
                </div>
                <p className="mb-1 max-w-full truncate text-center text-base font-black text-slate-900 sm:text-xl dark:text-slate-100">
                  {first.nickname}
                </p>
                <p className="mb-3 text-sm font-extrabold text-amber-800 dark:text-amber-300">
                  <AnimatedScore from={0} to={first.totalScore} durationMs={1600} /> pts
                </p>
                <div className="flex h-40 w-full flex-col items-center justify-center rounded-t-2xl border border-amber-300 bg-gradient-to-b from-amber-200 to-amber-100 shadow-md dark:border-amber-500/50 dark:from-amber-500/30 dark:to-amber-500/15">
                  <Award className="h-8 w-8 text-amber-800 dark:text-amber-200" />
                  <span className="text-2xl font-black text-amber-950 dark:text-amber-100">1° Oro</span>
                </div>
              </div>
            )}
          </div>

          {/* 3rd Place - Bronze */}
          <div className="flex flex-col items-center">
            {third ? (
              <div className="animate-podium-3 flex w-full flex-col items-center">
                <div className="animate-medal mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-orange-200 to-amber-300 text-2xl shadow-md">
                  🥉
                </div>
                <p className="mb-1 max-w-full truncate text-center text-sm font-extrabold text-slate-900 sm:text-base dark:text-slate-100">
                  {third.nickname}
                </p>
                <p className="mb-3 text-xs font-bold text-orange-800 dark:text-orange-300">
                  <AnimatedScore from={0} to={third.totalScore} durationMs={1100} /> pts
                </p>
                <div className="flex h-22 w-full flex-col items-center justify-center rounded-t-2xl border border-orange-300 bg-gradient-to-b from-orange-200 to-orange-100 dark:border-orange-500/50 dark:from-orange-500/30 dark:to-orange-500/15">
                  <Medal className="h-5 w-5 text-orange-800 dark:text-orange-200" />
                  <span className="text-lg font-black text-orange-950 dark:text-orange-100">3° Bronce</span>
                </div>
              </div>
            ) : (
              <div className="h-22 w-full rounded-t-2xl border border-slate-200 bg-slate-100/50 dark:border-slate-700 dark:bg-slate-800/50" />
            )}
          </div>
        </div>
      )}

      {/* Full Leaderboard */}
      <div className="relative z-10 space-y-2 rounded-2xl border border-violet-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-800/70">
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
          Tabla Final de Resultados
        </h3>
        {leaderboard.map((entry) => {
          const isMe = currentPlayerId && entry.playerId === currentPlayerId;
          return (
            <div
              key={entry.playerId}
              className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm ${
                isMe
                  ? 'bg-violet-100 ring-1 ring-violet-300 dark:bg-violet-500/20 dark:ring-violet-500/50'
                  : 'bg-slate-50 dark:bg-slate-900/50'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-6 font-black text-slate-700 dark:text-slate-300">#{entry.rank}</span>
                <span className="font-bold text-slate-900 dark:text-slate-100">{entry.nickname}</span>
              </div>
              <span className="font-black text-amber-800 dark:text-amber-300">
                <AnimatedScore from={0} to={entry.totalScore} durationMs={1200} /> pts
              </span>
            </div>
          );
        })}
      </div>

      <div className="relative z-10 flex justify-center">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-6 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
        >
          <Home className="h-4 w-4" />
          Volver al menú principal
        </Link>
      </div>
    </div>
  );
}
