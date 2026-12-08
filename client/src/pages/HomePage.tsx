import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Gamepad2,
  Globe,
  ListOrdered,
  Play,
  PlusCircle,
  Radio,
  Search,
  Shuffle,
  User as UserIcon,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { QuizSummary } from '../types';
import { useAuth } from '../context/AuthContext';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    apiFetch<{ quizzes: QuizSummary[] }>(`/api/quizzes/public${query}`)
      .then((res) => {
        if (!active) return;
        setQuizzes(res.quizzes);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search]);

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-100 via-rose-100/80 to-amber-100 p-7 shadow-lg shadow-violet-200/40 sm:p-10">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-300 bg-white/75 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-violet-900">
              Cuestionarios en tiempo real
            </span>
            <h1 className="text-3xl font-black tracking-tight text-slate-900 sm:text-5xl">
              Juega, compite contra el reloj y sube al podio.
            </h1>
            <p className="text-sm text-slate-700 sm:text-base">
              Crea tus propios cuestionarios con selección única, opción múltiple y enlazar
              respuestas. Rétate en <strong>Solitario</strong> o dirige una sala{' '}
              <strong>Host</strong> en vivo.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
            <Link
              to="/join"
              className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-emerald-400 bg-emerald-200 px-6 py-4 text-base font-black text-slate-900 shadow-md transition hover:scale-[1.02] hover:bg-emerald-300"
            >
              <Gamepad2 className="h-5 w-5 text-emerald-900" />
              Unirse a partida
            </Link>
            <Link
              to={user ? '/quizzes/new' : '/auth'}
              className="inline-flex items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white/85 px-6 py-3.5 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-white"
            >
              <PlusCircle className="h-4 w-4 text-violet-700" />
              {user ? 'Crear cuestionario' : 'Entrar para crear'}
            </Link>
          </div>
        </div>
      </section>

      {/* Public Quizzes Catalog */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black text-slate-900">
              <Globe className="h-6 w-6 text-violet-700" />
              Cuestionarios Públicos
            </h2>
            <p className="text-sm text-slate-600">
              Elige cualquier cuestionario público para jugarlo en Solitario o iniciar una sala Host.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cuestionario..."
              className="w-full rounded-xl border border-violet-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-52 animate-pulse rounded-2xl border border-violet-200 bg-white/60"
              />
            ))}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-10 text-center">
            <p className="text-base font-bold text-slate-800">
              Aún no hay cuestionarios públicos disponibles.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Crea uno y marca su visibilidad como <strong>Público</strong> para verlo aquí.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => (
              <article
                key={quiz.id}
                className="flex flex-col justify-between rounded-2xl border border-violet-200 bg-white/85 p-5 shadow-md shadow-violet-100/60 transition hover:border-violet-400"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 font-bold text-slate-800">
                      <UserIcon className="h-3 w-3 text-rose-700" /> {quiz.author.username}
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

                  <h3 className="text-lg font-extrabold text-slate-900">{quiz.title}</h3>
                  <p className="line-clamp-2 text-sm text-slate-600">
                    {quiz.description || 'Sin descripción.'}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-slate-200 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    {quiz._count.questions}{' '}
                    {quiz._count.questions === 1 ? 'pregunta' : 'preguntas'}
                  </p>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => navigate(`/solo/${quiz.id}`)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-100 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-emerald-200"
                    >
                      <Play className="h-4 w-4 text-emerald-800" />
                      Solitario
                    </button>
                    <button
                      onClick={() => {
                        if (!user) {
                          navigate('/auth');
                          return;
                        }
                        navigate(`/host/${quiz.id}`);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-violet-300 bg-violet-200 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-300"
                    >
                      <Radio className="h-4 w-4 text-violet-800" />
                      Host
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
