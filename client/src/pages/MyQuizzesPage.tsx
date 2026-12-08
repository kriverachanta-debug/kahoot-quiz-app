import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Edit3, PlusCircle, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { QuizSummary } from '../types';
import { QuizCard } from '../components/QuizCard';

export function MyQuizzesPage() {
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadQuizzes = () => {
    setLoading(true);
    apiFetch<{ quizzes: QuizSummary[] }>('/api/quizzes/mine')
      .then((res) => {
        setQuizzes(res.quizzes);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadQuizzes();
  }, []);

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`¿Seguro que deseas eliminar "${title}"?`)) return;
    try {
      await apiFetch(`/api/quizzes/${id}`, { method: 'DELETE' });
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleToggleFavorite = useCallback(async (quiz: QuizSummary) => {
    const nextFavorite = !quiz.isFavorite;
    setQuizzes((prev) =>
      prev.map((item) => (item.id === quiz.id ? { ...item, isFavorite: nextFavorite } : item))
    );
    try {
      await apiFetch(`/api/quizzes/${quiz.id}/favorite`, {
        method: nextFavorite ? 'POST' : 'DELETE',
      });
    } catch (err) {
      setQuizzes((prev) =>
        prev.map((item) => (item.id === quiz.id ? { ...item, isFavorite: !nextFavorite } : item))
      );
      setError((err as Error).message);
    }
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900">Mis Cuestionarios</h1>
          <p className="text-sm text-slate-600">
            Administra tus cuestionarios públicos y privados. Los privados puedes probarlos en
            Solitario; hazlos públicos para iniciar salas Host.
          </p>
        </div>

        <Link
          to="/quizzes/new"
          className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300"
        >
          <PlusCircle className="h-4 w-4 text-violet-800" />
          Nuevo cuestionario
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-white/70" />
          ))}
        </div>
      ) : quizzes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-12 text-center">
          <p className="text-lg font-bold text-slate-800">Aún no has creado cuestionarios</p>
          <p className="mt-1 text-sm text-slate-600">
            Crea el primero añadiendo preguntas manuales de opción única, múltiple o enlazar.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {quizzes.map((quiz) => (
            <QuizCard
              key={quiz.id}
              quiz={quiz}
              onSolo={() => navigate(`/solo/${quiz.id}`)}
              onHost={() => navigate(`/host/${quiz.id}`)}
              hostDisabled={quiz.visibility !== 'PUBLIC'}
              onToggleFavorite={() => void handleToggleFavorite(quiz)}
              extraActions={
                <>
                  <button
                    onClick={() => navigate(`/quizzes/${quiz.id}/edit`)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>
                  <button
                    onClick={() => void handleDelete(quiz.id, quiz.title)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-300 bg-rose-100 px-3 py-2 text-xs font-bold text-rose-900 transition hover:bg-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Eliminar
                  </button>
                </>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
