import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { QuizSummary } from '../types';

interface QuizCardForConversionProps {
  quiz: QuizSummary;
  onConvert: () => void;
}

function QuizCardForConversion({ quiz, onConvert }: QuizCardForConversionProps) {
  return (
    <article className="flex items-center justify-between gap-3 rounded-xl border border-violet-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
        </div>
        <div>
          <h4 className="font-bold text-slate-900 dark:text-slate-100 truncation">{quiz.title}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncation">
            {quiz._count.questions} pregunta{quiz._count.questions === 1 ? '' : 's'}
          </p>
        </div>
      </div>
      <button
        onClick={onConvert}
        className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
      >
        Convertir
        <ArrowRight className="h-3.5 w-3.5" />
      </button>
    </article>
  );
}

export function QuizToFlashcardsPage() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQuizzes = useCallback(() => {
    setLoading(true);
    apiFetch<{ quizzes: QuizSummary[] }>('/api/quizzes/mine')
      .then((res) => {
        setQuizzes(res.quizzes);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadQuizzes();
  }, [loadQuizzes]);

  const handleConvert = async (quiz: QuizSummary) => {
    const title = prompt(
      `Título para el set de flashcards (basado en "${quiz.title}"):`,
      `${quiz.title} - Flashcards`
    );
    if (!title) return;

    const visibility = confirm('¿Quieres que el set sea público? (Cancelar = privado)')
      ? 'PUBLIC'
      : 'PRIVATE';

    try {
      const res = await apiFetch<{
        set: { id: string; title: string };
        flashcards: Array<{ id: string; front: string; back: string }>;
      }>(`/api/flashcards/quizzes/${quiz.id}/to-flashcards`, {
        method: 'POST',
        body: JSON.stringify({ title, description: '', visibility }),
      });

      navigate(`/flashcards/${res.set.id}/practice`);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">
            Convertir cuestionario a flashcards
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Selecciona uno de tus cuestionarios para convertirlo en un set de
            flashcards. La respuesta correcta de cada pregunta se usará como el reverso de la tarjeta.
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al inicio
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-white/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </div>
          <p className="text-lg font-bold text-slate-800 dark:text-slate-200">
            Aún no tienes cuestionarios
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Crea un cuestionario primero para poder convertirlo en flashcards.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <QuizCardForConversion
              key={quiz.id}
              quiz={quiz}
              onConvert={() => handleConvert(quiz)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
