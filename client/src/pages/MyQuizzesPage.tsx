import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Edit3, Globe, Lock, Play, PlusCircle, Radio, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { QuizSummary } from '../types';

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
        <div className="space-y-3">
          {[1, 2].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-2xl bg-white/70" />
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
        <div className="space-y-4">
          {quizzes.map((quiz) => {
            const isPublic = quiz.visibility === 'PUBLIC';
            return (
              <div
                key={quiz.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-200 bg-white/85 p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        isPublic
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isPublic ? (
                        <>
                          <Globe className="h-3 w-3" /> Público
                        </>
                      ) : (
                        <>
                          <Lock className="h-3 w-3" /> Privado
                        </>
                      )}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {quiz._count.questions}{' '}
                      {quiz._count.questions === 1 ? 'pregunta' : 'preguntas'} ·{' '}
                      {quiz.questionOrder === 'RANDOM' ? 'Orden aleatorio' : 'Orden de creación'}
                    </span>
                  </div>
                  <h2 className="text-xl font-extrabold text-slate-900">{quiz.title}</h2>
                  {quiz.description && (
                    <p className="text-sm text-slate-600">{quiz.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => navigate(`/solo/${quiz.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3.5 py-2 text-xs font-bold text-slate-900 transition hover:bg-emerald-200"
                  >
                    <Play className="h-3.5 w-3.5 text-emerald-800" />
                    Solitario
                  </button>

                  <button
                    disabled={!isPublic}
                    title={
                      isPublic
                        ? 'Crear sala Host'
                        : 'Cambia la visibilidad a Público para iniciar modo Host'
                    }
                    onClick={() => navigate(`/host/${quiz.id}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-200 px-3.5 py-2 text-xs font-bold text-slate-900 transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Radio className="h-3.5 w-3.5 text-violet-800" />
                    Host
                  </button>

                  <button
                    onClick={() => navigate(`/quizzes/${quiz.id}/edit`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 transition hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Editar
                  </button>

                  <button
                    onClick={() => handleDelete(quiz.id, quiz.title)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-rose-100 px-3 py-2 text-xs font-bold text-rose-900 transition hover:bg-rose-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
