import { useEffect, useState } from 'react';
import { FolderKanban, Plus, X } from 'lucide-react';
import { apiFetch, addQuizToFolder } from '../lib/api';
import { FolderSummary } from '../types';

interface AddToFolderDialogProps {
  open: boolean;
  quizId: string;
  onClose: () => void;
  onAdded?: () => void;
}

export function AddToFolderDialog({ open, quizId, onClose, onAdded }: AddToFolderDialogProps) {
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    apiFetch<{ folders: FolderSummary[] }>('/api/folders/mine')
      .then((res) => {
        setFolders(res.folders);
        setError('');
      })
      .catch(() => setError('No se pudieron cargar las listas.'))
      .finally(() => setLoading(false));
  }, [open]);

  const handleAdd = async (folderId: string) => {
    setError('');
    setLoading(true);
    try {
      await addQuizToFolder(folderId, quizId);
      onAdded?.();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="relative w-full max-w-md mx-auto p-4">
        <div className="rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900/90">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
              <FolderKanban className="h-5 w-5" />
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
              Añadir a una lista
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 rounded-xl p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
              {error}
            </div>
          )}

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {folders.length === 0 && !loading ? (
              <div className="rounded-xl border border-dashed border-violet-300 bg-white/60 p-6 text-center dark:border-slate-600 dark:bg-slate-800/60">
                <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  Aún no tienes listas. Crea una desde "Mis listas".
                </p>
              </div>
            ) : (
              folders.map((folder) => (
                <button
                  key={folder.id}
                  onClick={() => handleAdd(folder.id)}
                  disabled={loading}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition disabled:opacity-60 ${
                    folder.visibility === 'PUBLIC'
                      ? 'border-violet-300 bg-white text-slate-900 dark:border-violet-500/40 dark:bg-slate-800 dark:text-slate-100 hover:bg-violet-50 dark:hover:bg-violet-500/10 dark:hover:bg-slate-700'
                      : 'border-slate-300 bg-white text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Plus className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    <div>
                      <p className="font-bold text-slate-900 dark:text-slate-100">
                        {folder.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {folder.quizCount} quiz{ folder.quizCount === 1 ? '' : 's' } · {folder.visibility}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-slate-400 dark:text-slate-500">
                    Añadir
                  </span>
                </button>
              ))
            )}
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
