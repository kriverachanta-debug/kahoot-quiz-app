import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Plus, FolderKanban, Globe, Lock, Trash2, Edit3 } from 'lucide-react';
import {
  listMyFlashcardSets,
  listPublicFlashcardSets,
  deleteFlashcardSet,
} from '../lib/api';
import { FlashcardSetSummary } from '../types';

interface FlashcardSetCardProps {
  set: FlashcardSetSummary;
  onPractice: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

export function FlashcardSetCard({
  set,
  onPractice,
  onEdit,
  onDelete,
  showActions = false,
}: FlashcardSetCardProps) {
  const isPublic = set.visibility === 'PUBLIC';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white/85 shadow-md shadow-violet-100/60 transition hover:border-violet-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900/85 dark:hover:border-violet-500/60">
      <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-violet-200 via-rose-100 to-amber-100 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700">
        <div className="flex items-center gap-3 p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <Play className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 truncation">
              {set.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncation">
              {set.description || 'Sin descripción'}
            </p>
          </div>
        </div>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
          {isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
          {isPublic ? 'Público' : 'Privado'}
        </span>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-100 px-2 py-0.5 font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-200">
            <FolderKanban className="h-3 w-3 text-slate-700 dark:text-slate-300" />
            {set.owner?.username || 'Desconocido'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-100 px-2 py-0.5 font-bold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100">
            {set.cardCount}{' '}
            {set.cardCount === 1 ? 'tarjeta' : 'tarjetas'}
          </span>
        </div>

        <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={onPractice}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
          >
            Practicar
          </button>
        </div>
      </div>

      {showActions && onEdit && onDelete && (
        <div className="flex justify-end gap-2 p-3 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            onClick={onEdit}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <Edit3 className="h-3.5 w-3.5" /> Editar
          </button>
          <button
            onClick={onDelete}
            className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
          >
            <Trash2 className="h-3.5 w-3.5" /> Eliminar
          </button>
        </div>
      )}
    </article>
  );
}

export function FlashcardsPage() {
  const [mySets, setMySets] = useState<FlashcardSetSummary[]>([]);
  const [publicSets, setPublicSets] = useState<FlashcardSetSummary[]>([]);
  const [activeTab, setActiveTab] = useState<'mine' | 'public'>('mine');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadMySets = useCallback(() => {
    setLoading(true);
    listMyFlashcardSets()
      .then((res) => {
        setMySets(res.sets);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  const loadPublicSets = useCallback(() => {
    listPublicFlashcardSets()
      .then((res) => {
        setPublicSets(res.sets);
      })
      .catch((err) => setError((err as Error).message));
  }, []);

  useEffect(() => {
    loadMySets();
    loadPublicSets();
  }, [loadMySets, loadPublicSets]);

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`¿Eliminar el set "${title}"? Se perderán todas las tarjetas.`)) return;
    try {
      await deleteFlashcardSet(id);
      setMySets((prev) => prev.filter((s) => s.id !== id));
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">
            Mis Flashcards
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Practica con tarjetas de memoria. Crea tus propios sets o practica con sets públicos.
          </p>
        </div>

        <Link
          to="/flashcards/new"
          className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
        >
          <Plus className="h-4 w-4 text-violet-800 dark:text-violet-300" />
          Nuevo set
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="flex gap-2">
        <button
          onClick={() => setActiveTab('mine')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'mine'
              ? 'border-violet-300 bg-violet-50 text-slate-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100'
              : 'border-slate-300 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-100'
          }`}
        >
          Mis sets
        </button>
        <button
          onClick={() => setActiveTab('public')}
          className={`px-4 py-2 rounded-xl border text-sm font-bold transition ${
            activeTab === 'public'
              ? 'border-violet-300 bg-violet-50 text-slate-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100'
              : 'border-slate-300 bg-white text-slate-600 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-100'
          }`}
        >
          Públicos
        </button>
      </div>

      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
        {activeTab === 'mine' ? 'Mis sets' : 'Sets públicos'}
      </h2>

      {loading && activeTab === 'mine' ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-white/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : activeTab === 'mine' && mySets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <Play className="h-8 w-8" />
          </div>
          <p className="text-lg font-bold text-slate-800 dark:text-slate-200">
            Aún no tienes sets de flashcards
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Crea tu primer set para empezar a practicar con tarjetas de memoria.
          </p>
        </div>
      ) : activeTab === 'public' && publicSets.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Aún no hay sets públicos de flashcards.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(activeTab === 'mine' ? mySets : publicSets).map((set) => (
            <FlashcardSetCard
              key={set.id}
              set={set}
              onPractice={() => {
                window.location.href = `/flashcards/${set.id}/practice`;
              }}
              onEdit={() => {
                window.location.href = `/flashcards/${set.id}/edit`;
              }}
              onDelete={() => handleDelete(set.id, set.title)}
              showActions={activeTab === 'mine'}
            />
          ))}
        </div>
      )}
    </div>
  );
}
