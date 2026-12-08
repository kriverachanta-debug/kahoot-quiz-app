import React from 'react';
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

interface QuizCardProps {
  quiz: QuizSummary;
  onSolo: () => void;
  onHost: () => void;
  onToggleFavorite?: () => void;
  showFavorite?: boolean;
  hostDisabled?: boolean;
  extraActions?: React.ReactNode;
}

export function QuizCard({
  quiz,
  onSolo,
  onHost,
  onToggleFavorite,
  showFavorite = true,
  hostDisabled = false,
  extraActions,
}: QuizCardProps) {
  const isPublic = quiz.visibility === 'PUBLIC';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white/85 shadow-md shadow-violet-100/60 transition hover:border-violet-400 hover:shadow-lg">
      <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-violet-200 via-rose-100 to-amber-100">
        {quiz.coverImageUrl ? (
          <img
            src={quiz.coverImageUrl}
            alt={`Portada de ${quiz.title}`}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Sparkles className="h-10 w-10 text-violet-500/70" />
          </div>
        )}

        {showFavorite && onToggleFavorite && (
          <button
            type="button"
            onClick={onToggleFavorite}
            title={quiz.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            aria-label={quiz.isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
            aria-pressed={quiz.isFavorite}
            className="absolute right-3 top-3 rounded-full border border-white/70 bg-white/90 p-2 text-slate-600 shadow-md backdrop-blur transition hover:scale-105 hover:text-rose-600"
          >
            <Heart
              className={`h-5 w-5 transition ${quiz.isFavorite ? 'fill-current text-rose-600' : ''}`}
            />
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 font-bold text-slate-800">
            <UserIcon className="h-3 w-3 text-rose-700" />
            {quiz.author.username}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-sky-100 px-2 py-0.5 font-bold text-sky-950">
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

        <h3 className="mt-2.5 text-lg font-extrabold text-slate-900">{quiz.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">
          {quiz.description || 'Sin descripción.'}
        </p>

        {quiz.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {quiz.tags.slice(0, 5).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900"
              >
                #{tag}
              </span>
            ))}
            {quiz.tags.length > 5 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                +{quiz.tags.length - 5}
              </span>
            )}
          </div>
        )}

        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs font-bold uppercase tracking-wider text-slate-500">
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
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-emerald-200"
            >
              <Play className="h-4 w-4 text-emerald-800" />
              Solitario
            </button>
            <button
              disabled={hostDisabled}
              title={hostDisabled ? 'Cambia la visibilidad a Público para iniciar modo Host' : 'Crear sala Host'}
              onClick={onHost}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-200 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Radio className="h-4 w-4 text-violet-800" />
              Host
            </button>
          </div>

          {extraActions && <div className="mt-2 grid grid-cols-2 gap-2.5">{extraActions}</div>}
        </div>
      </div>
    </article>
  );
}
