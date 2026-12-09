import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Play, FolderKanban, Lock, Globe, Trash2 } from 'lucide-react';
import { getFolder, removeQuizFromFolder } from '../lib/api';
import { FolderDetail, FolderQuizItem } from '../types';
import { AddToFolderDialog } from '../components/AddToFolderDialog';
import { FolderForm } from '../components/FolderForm';

export function FolderDetailPage() {
  const { id } = useParams();
  const [folder, setFolder] = useState<FolderDetail['folder'] | null>(null);
  const [quizzes, setQuizzes] = useState<FolderQuizItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openForm, setOpenForm] = useState(false);
  const [openAdd, setOpenAdd] = useState(false);

  const loadFolder = useCallback(() => {
    if (!id) return;
    setLoading(true);
    getFolder(id)
      .then((res) => {
        setFolder(res.folder);
        setQuizzes(res.quizzes);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadFolder();
  }, [loadFolder]);

  const handleRemoveQuiz = async (quizId: string) => {
    if (!folder) return;
    if (!confirm('¿Quitar este cuestionario de la lista?')) return;
    try {
      await removeQuizFromFolder(folder.id, quizId);
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      setFolder((prev) => (prev ? { ...prev, quizCount: prev.quizCount - 1 } : prev));
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSaveFolder = () => {
    setOpenForm(false);
    loadFolder();
  };

  const handleQuizAdded = () => {
    setOpenAdd(false);
    loadFolder();
  };

  if (!id) return <div>Carpeta no especificada.</div>;

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Cargando lista...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-5 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
        <Link to="/" className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
          Volver al inicio
        </Link>
      </div>
    );
  }

  const currentFolder = folder!;
  const isOwner = currentFolder.isOwner;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">
            {currentFolder.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {quizzes.length} cuestionario{quizzes.length === 1 ? '' : 's'} ·{' '}
            {currentFolder.visibility === 'PUBLIC' ? 'Público' : 'Privado'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {isOwner && (
            <button
              onClick={() => setOpenAdd(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              Añadir quiz
            </button>
          )}
          {isOwner && (
            <button
              onClick={() => setOpenForm(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>
              Editar
            </button>
          )}
          <Link
            to="/folders"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Volver a mis listas
          </Link>
        </div>
      </div>

      {isOwner && openForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md">
            <FolderForm
              onSave={handleSaveFolder}
              onClose={() => setOpenForm(false)}
              initial={{
                id: currentFolder.id,
                title: currentFolder.title,
                visibility: currentFolder.visibility as 'PUBLIC' | 'PRIVATE',
              }}
            />
          </div>
        </div>
      )}

      {openAdd && (
        <AddToFolderDialog
          open={openAdd}
          quizId=""
          onClose={() => setOpenAdd(false)}
          onAdded={handleQuizAdded}
        />
      )}

      {error && (
        <div className="mb-6 rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/90">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
              <FolderKanban className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Cuestionarios en la lista
              </p>
              <span className="text-sm font-medium text-slate-900 dark:text-slate-200">
                {quizzes.length}
              </span>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
            {currentFolder.visibility === 'PUBLIC' ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {currentFolder.visibility === 'PUBLIC' ? 'Público' : 'Privado'}
          </span>
        </div>

        {quizzes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-violet-300 bg-white/60 p-10 text-center dark:border-slate-600 dark:bg-slate-800/60">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              Esta lista está vacía. Añade cuestionarios públicos para empezar.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {quizzes.map((quiz, idx) => (
              <FolderQuizRow
                key={quiz.id}
                quiz={quiz}
                position={idx + 1}
                onRemove={() => handleRemoveQuiz(quiz.id)}
                isOwner={isOwner}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FolderQuizRow({
  quiz,
  position,
  onRemove,
  isOwner,
}: {
  quiz: FolderQuizItem;
  position: number;
  onRemove: () => void;
  isOwner: boolean;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-violet-200 bg-white p-3 shadow-sm transition hover:border-violet-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-violet-500/60">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300 shrink-0">
        {position}
      </div>

      <Link
        to={`/solo/${quiz.id}`}
        className="flex-1 min-w-0"
      >
        <div className="flex items-center gap-3">
          {quiz.coverImageUrl ? (
            <img src={quiz.coverImageUrl} alt={quiz.title} className="h-12 w-12 rounded-xl object-cover" />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-100 text-violet-500/70 dark:bg-violet-900/50 dark:text-violet-400">
              <Play className="h-6 w-6" />
            </div>
          )}
          <div className="min-w-0">
            <h4 className="font-bold text-slate-900 dark:text-slate-100 truncate">
              {quiz.title}
            </h4>
            {quiz.description && (
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 truncate">
                {quiz.description}
              </p>
            )}
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {quiz.author.username} · {quiz.questionCount} pregunta{quiz.questionCount === 1 ? '' : 's'}
            </p>
          </div>
        </div>
      </Link>

      {isOwner && (
        <button
          onClick={onRemove}
          className="rounded-lg p-2 text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
