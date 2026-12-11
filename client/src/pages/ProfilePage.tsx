import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FolderKanban, Gamepad2, User, Heart, Play, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { FolderSummary, QuizSummary, FlashcardSetSummary } from '../types';
import { FolderCard } from '../components/FolderCard';
import { QuizCard } from '../components/QuizCard';

interface ProfilePageProps {
  userId?: string;
}

export function ProfilePage({ userId }: ProfilePageProps) {
  const [owner, setOwner] = useState<{ id: string; username: string } | null>(null);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummary[]>([]);
  const [favorites, setFavorites] = useState<QuizSummary[]>([]);
  const [flashcardSets, setFlashcardSets] = useState<FlashcardSetSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'favorites' | 'quizzes' | 'flashcards' | 'lists'>('profile');

  const loadProfile = useCallback(() => {
    if (!userId) return;
    setLoading(true);
    setError('');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    Promise.all([
      apiFetch<{ user: { id: string; username: string } }>(`/api/folders/users/${userId}`, { signal: controller.signal }),
      apiFetch<{ folders: FolderSummary[] }>(`/api/folders/users/${userId}/folders`, { signal: controller.signal }),
      apiFetch<{ quizzes: QuizSummary[] }>(`/api/folders/users/${userId}/quizzes`, { signal: controller.signal }),
      apiFetch<{ quizzes: QuizSummary[] }>(`/api/folders/users/${userId}/favorites`, { signal: controller.signal }),
      apiFetch<{ sets: FlashcardSetSummary[] }>(`/api/folders/users/${userId}/flashcards`, { signal: controller.signal }),
    ])
      .then(([userRes, foldersRes, quizzesRes, favoritesRes, flashcardsRes]) => {
        setOwner(userRes.user);
        setFolders(foldersRes.folders);
        setQuizzes(quizzesRes.quizzes);
        setFavorites(favoritesRes.quizzes);
        setFlashcardSets(flashcardsRes.sets);
        setError('');
      })
      .catch((err) => {
        if (err.name === 'AbortError') {
          setError('El servidor no respondió. Verifica que esté corriendo en el puerto 4000.');
        } else {
          setError((err as Error).message);
        }
      })
      .finally(() => {
        clearTimeout(timeoutId);
        setLoading(false);
      });
  }, [userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Cargando perfil...
      </div>
    );
  }

  if (error || !owner) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-5 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error || 'Usuario no encontrado.'}
        </div>
        <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
          Volver al inicio
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {/* Header de perfil */}
      <div className="rounded-3xl border border-violet-200 bg-white/90 p-8 text-center shadow-xl dark:border-slate-700 dark:bg-slate-900/90">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-violet-100 text-violet-700 mx-auto mb-4 dark:bg-violet-900/50 dark:text-violet-400">
          <User className="h-12 w-12" />
        </div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">{owner.username}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Perfil público</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <FolderKanban className="h-3 w-3" /> {folders.length} listas
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Gamepad2 className="h-3 w-3" /> {quizzes.length} cuestionarios
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Heart className="h-3 w-3" /> {favorites.length} favoritos
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 px-3 py-1 text-xs font-bold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <Sparkles className="h-3 w-3" /> {flashcardSets.length} sets de flashcards
          </span>
        </div>
      </div>

      {/* Pestañas */}
      <div className="mt-8 flex flex-wrap justify-center gap-1">
        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'profile'
              ? 'border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white'
          }`}
        >
          Perfil
        </button>
        <button
          onClick={() => setActiveTab('favorites')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'favorites'
              ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-100'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white'
          }`}
        >
          Favoritos
        </button>
        <button
          onClick={() => setActiveTab('quizzes')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'quizzes'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-100'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white'
          }`}
        >
          Cuestionarios
        </button>
        <button
          onClick={() => setActiveTab('flashcards')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'flashcards'
              ? 'border-violet-300 bg-violet-50 text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white'
          }`}
        >
          Flashcards
        </button>
        <button
          onClick={() => setActiveTab('lists')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'lists'
              ? 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/20 dark:text-sky-100'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white'
          }`}
        >
          Listas
        </button>
      </div>

      {/* Contenido de pestañas */}
      <div className="mt-6">
        {activeTab === 'profile' && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard
              icon={<User className="h-5 w-5 text-slate-600 dark:text-slate-400" />}
              label="Usuario"
              value={owner.username}
            />
            <StatCard
              icon={<FolderKanban className="h-5 w-5 text-slate-600 dark:text-slate-400" />}
              label="Listas creadas"
              value={folders.length}
            />
            <StatCard
              icon={<Gamepad2 className="h-5 w-5 text-slate-600 dark:text-slate-400" />}
              label="Cuestionarios creados"
              value={quizzes.length}
            />
            <StatCard
              icon={<Heart className="h-5 w-5 text-slate-600 dark:text-slate-400" />}
              label="Cuestionarios favoritos"
              value={favorites.length}
            />
            <StatCard
              icon={<Sparkles className="h-5 w-5 text-slate-600 dark:text-slate-400" />}
              label="Sets de flashcards"
              value={flashcardSets.length}
            />
          </div>
        )}

        {activeTab === 'favorites' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {favorites.length === 0 ? (
              <div className="col-span-3 rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
                <Heart className="mx-auto mb-3 h-12 w-12 text-violet-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {owner.username} no tiene cuestionarios favoritos todavía.
                </p>
              </div>
            ) : (
              favorites.map((quiz) => (
                <QuizCard key={quiz.id} quiz={quiz} onSolo={() => {}} onHost={() => {}} />
              ))
            )}
          </div>
        )}

        {activeTab === 'quizzes' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {quizzes.length === 0 ? (
              <div className="col-span-3 rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
                <Gamepad2 className="mx-auto mb-3 h-12 w-12 text-violet-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {owner.username} no ha creado cuestionarios todavía.
                </p>
              </div>
            ) : (
              quizzes.map((quiz) => (
                <QuizCard key={quiz.id} quiz={quiz} onSolo={() => {}} onHost={() => {}} />
              ))
            )}
          </div>
        )}

        {activeTab === 'flashcards' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {flashcardSets.length === 0 ? (
              <div className="col-span-3 rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
                <Sparkles className="mx-auto mb-3 h-12 w-12 text-violet-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {owner.username} no tiene sets de flashcards todavía.
                </p>
              </div>
            ) : (
              flashcardSets.map((set) => (
                <FlashcardSetCard key={set.id} set={set} />
              ))
            )}
          </div>
        )}

        {activeTab === 'lists' && (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {folders.length === 0 ? (
              <div className="col-span-3 rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
                <FolderKanban className="mx-auto mb-3 h-12 w-12 text-violet-400" />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {owner.username} no tiene listas todavía.
                </p>
              </div>
            ) : (
              folders.map((folder) => (
                <FolderCard key={folder.id} folder={folder} />
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-violet-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex items-center gap-3 mb-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
          {icon}
        </div>
      </div>
      <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{value}</p>
      <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{label}</p>
    </div>
  );
}

function FlashcardSetCard({ set }: { set: FlashcardSetSummary }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white/85 shadow-md shadow-violet-100/60 transition hover:border-violet-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900/85 dark:hover:border-violet-500/60">
      <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-violet-200 via-rose-100 to-amber-100 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700">
        <div className="flex items-center gap-3 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <Sparkles className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 truncation">{set.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncation">{set.description || 'Sin descripción'}</p>
          </div>
        </div>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
          {set.visibility === 'PUBLIC' ? 'Público' : 'Privado'}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-100 px-2 py-0.5 font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-200">
            {set.cardCount} tarjeta{set.cardCount === 1 ? '' : 's'}
          </span>
        </div>
        <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700">
          <Link
            to={`/flashcards/${set.id}/practice`}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
          >
            <Play className="h-4 w-4 text-violet-700 dark:text-violet-400" />
            Practicar
          </Link>
        </div>
      </div>
    </article>
  );
}
