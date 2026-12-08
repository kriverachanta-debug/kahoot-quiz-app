import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Gamepad2, Globe, Heart, PlusCircle, Search } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { QuizSummary } from '../types';
import { useAuth } from '../context/AuthContext';
import { QuizCard } from '../components/QuizCard';

type Scope = 'all' | 'favorites';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [search, setSearch] = useState('');
  const [scope, setScope] = useState<Scope>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    const query = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
    const path =
      scope === 'favorites' ? '/api/quizzes/favorites' : `/api/quizzes/public${query}`;

    apiFetch<{ quizzes: QuizSummary[] }>(path)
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
  }, [search, scope, user?.id]);

  const handleToggleFavorite = useCallback(
    async (quiz: QuizSummary) => {
      if (!user) {
        navigate('/auth');
        return;
      }

      const nextFavorite = !quiz.isFavorite;
      setQuizzes((prev) =>
        prev.map((item) => (item.id === quiz.id ? { ...item, isFavorite: nextFavorite } : item))
      );

      try {
        await apiFetch(`/api/quizzes/${quiz.id}/favorite`, {
          method: nextFavorite ? 'POST' : 'DELETE',
        });
        if (!nextFavorite && scope === 'favorites') {
          setQuizzes((prev) => prev.filter((item) => item.id !== quiz.id));
        }
      } catch (err) {
        setQuizzes((prev) =>
          prev.map((item) =>
            item.id === quiz.id ? { ...item, isFavorite: !nextFavorite } : item
          )
        );
        setError((err as Error).message);
      }
    },
    [user, navigate, scope]
  );

  const handleHost = (quiz: QuizSummary) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    navigate(`/host/${quiz.id}`);
  };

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
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="flex items-center gap-2 text-2xl font-black text-slate-900">
              {scope === 'favorites' ? (
                <Heart className="h-6 w-6 fill-current text-rose-600" />
              ) : (
                <Globe className="h-6 w-6 text-violet-700" />
              )}
              {scope === 'favorites' ? 'Mis Favoritos' : 'Cuestionarios Públicos'}
            </h2>
            <p className="text-sm text-slate-600">
              {scope === 'favorites'
                ? 'Los cuestionarios que guardaste con el corazón.'
                : 'Elige cualquier cuestionario público para jugarlo en Solitario o iniciar una sala Host.'}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
            {user && (
              <div className="inline-flex rounded-xl border border-violet-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    scope === 'all'
                      ? 'bg-violet-200 text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setScope('favorites')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    scope === 'favorites'
                      ? 'bg-rose-200 text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" />
                  Favoritos
                </button>
              </div>
            )}

            {scope === 'all' && (
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por título, descripción o etiqueta..."
                  className="w-full rounded-xl border border-violet-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 animate-pulse rounded-2xl border border-violet-200 bg-white/60"
              />
            ))}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-10 text-center">
            {scope === 'favorites' ? (
              <>
                <Heart className="mx-auto mb-2 h-8 w-8 text-rose-400" />
                <p className="text-base font-bold text-slate-800">
                  Aún no tienes cuestionarios favoritos.
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Pulsa el corazón en cualquier cuestionario para guardarlo aquí.
                </p>
              </>
            ) : (
              <>
                <p className="text-base font-bold text-slate-800">
                  Aún no hay cuestionarios públicos disponibles.
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Crea uno y marca su visibilidad como <strong>Público</strong> para verlo aquí.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.map((quiz) => (
              <QuizCard
                key={quiz.id}
                quiz={quiz}
                onSolo={() => navigate(`/solo/${quiz.id}`)}
                onHost={() => handleHost(quiz)}
                onToggleFavorite={() => void handleToggleFavorite(quiz)}
                hostDisabled={false}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
