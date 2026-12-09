import React, { useState } from 'react';
import {
  Globe,
  Heart,
  ListOrdered,
  Lock,
  Play,
  Radio,
  Shuffle,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { QuizSummary } from '../types';
import { AddToFolderDialog } from './AddToFolderDialog';

interface QuizCardProps {
  quiz: QuizSummary;
  onSolo: () => void;
  onHost: () => void;
  onToggleFavorite?: () => void;
  onAddToFolder?: (quizId: string) => void;
  showFavorite?: boolean;
  hostDisabled?: boolean;
  extraActions?: React.ReactNode;
}

export function QuizCard({
  quiz,
  onSolo,
  onHost,
  onToggleFavorite,
  onAddToFolder,
  showFavorite = true,
  hostDisabled = false,
  extraActions,
}: QuizCardProps) {
  const isPublic = quiz.visibility === 'PUBLIC';
  const [openAdd, setOpenAdd] = useState(false);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white/85 shadow-md shadow-violet-100/60 transition hover:border-violet-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900/85 dark:shadow-black/40 dark:hover:border-violet-500/60">
      <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-violet-200 via-rose-100 to-amber-100 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700">
        {quiz.coverImageUrl ? (
          <img
            src={quiz.coverImageUrl}
            alt={`Portada de ${quiz.title}`}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Sparkles className="h-10 w-10 text-violet-500/70 dark:text-violet-400/70" />
          </div>
        )}

        {showFavorite && onToggleFavorite && (
          <div className="absolute right-3 top-3 flex items-center gap-2">
            {isPublic && onAddToFolder && (
              <button
                type="button"
                onClick={() => {
                  setOpenAdd(true);
                  onAddToFolder(quiz.id);
                }}
                title="Añadir a lista"
                aria-label="Añadir a lista"
                className="rounded-full border border-white/70 bg-white/90 p-1.5 text-slate-600 shadow-md backdrop-blur transition hover:scale-105 hover:bg-white dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <svg
                  className="h-4 w-4"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleFavorite}
              title={quiz.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              aria-label={quiz.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              aria-pressed={quiz.isFavorite}
              className="rounded-full border border-white/70 bg-white/90 p-2 text-slate-600 shadow-md backdrop-blur transition hover:scale-105 hover:text-rose-600 dark:border-slate-600 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:text-rose-400"
            >
              <Heart
                className={`h-5 w-5 transition ${quiz.isFavorite ? 'fill-current text-rose-600 dark:text-rose-400' : ''}`}
              />
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 font-bold text-slate-800 dark:bg-rose-500/20 dark:text-rose-100">
            <UserIcon className="h-3 w-3 text-rose-700 dark:text-rose-300" />
            {quiz.author.username}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-0.5 font-bold text-sky-950 dark:bg-sky-500/20 dark:text-sky-100">
            {quiz.questionOrder === 'RANDOM' ? (
              <>
                <Shuffle className="h-3 w-3" /> Aleatorio
              </>
            ) : (
              <>
                <ListOrdered className="h-3 w-3" /> En orden
              </>
            )}
          </span>
        </div>

        <h3 className="mt-2.5 text-lg font-extrabold text-slate-900 dark:text-slate-100">{quiz.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
          {quiz.description || 'Sin descripción.'}
        </p>

        {quiz.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {quiz.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100"
              >
                #{tag}
              </span>
            ))}
            {quiz.tags.length > 5 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                +{quiz.tags.length - 5}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-700 dark:text-slate-400">
            <span>
              {quiz._count.questions}{' '}
              {quiz._count.questions === 1 ? 'pregunta' : 'preguntas'}
            </span>
            <span className="inline-flex items-center gap-1">
              {isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
              {isPublic ? 'Público' : 'Privado'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              onClick={onSolo}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-emerald-200 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
            >
              <Play className="h-4 w-4 text-emerald-800 dark:text-emerald-300" />
              Solitario
            </button>
            <button
              disabled={hostDisabled}
              title={hostDisabled ? 'Cambia la visibilidad a Público para iniciar modo Host' : 'Crear sala Host'}
              onClick={onHost}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-200 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-45 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
            >
              <Radio className="h-4 w-4 text-violet-800 dark:text-violet-300" />
              Host
            </button>
          </div>

          {extraActions && <div className="mt-2 grid grid-cols-2 gap-2.5">{extraActions}</div>}
        </div>
      </div>

      {isPublic && onAddToFolder && (
        <AddToFolderDialog
          open={openAdd}
          quizId={quiz.id}
          onClose={() => setOpenAdd(false)}
        />
      )}
    </article>
  );
}

