import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlusCircle, FolderKanban } from 'lucide-react';
import { listMyFolders, deleteFolder } from '../lib/api';
import { FolderSummary } from '../types';
import { FolderForm } from '../components/FolderForm';
import { FolderCard } from '../components/FolderCard';

export function FoldersPage() {
  const navigate = useNavigate();
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openForm, setOpenForm] = useState(false);
  const [editing, setEditing] = useState<FolderSummary | null>(null);

  const loadFolders = useCallback(() => {
    setLoading(true);
    listMyFolders()
      .then((res) => {
        setFolders(res.folders);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadFolders();
  }, [loadFolders]);

  const handleCreate = (folder: { id: string; title: string; visibility: string }) => {
    setOpenForm(false);
    setEditing(null);
    loadFolders();
    navigate(`/folders/${folder.id}`);
  };

  const handleEdit = (folder: FolderSummary) => {
    setEditing(folder);
    setOpenForm(true);
  };

  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`¿Eliminar la lista "${title}"? Se perderán los cuestionarios guardados en ella.`)) return;
    try {
      await deleteFolder(id);
      setFolders((prev) => prev.filter((f) => f.id !== id));
      setError('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">Mis listas</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Organiza tus cuestionarios públicos favoritos en listas públicas o privadas.
          </p>
        </div>

        <button
          onClick={() => setOpenForm(true)}
          className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-5 py-3 text-sm font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
        >
          <PlusCircle className="h-4 w-4 text-violet-800 dark:text-violet-300" />
          Nueva lista
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      {openForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md">
            <FolderForm
              onSave={handleCreate}
              onClose={() => setOpenForm(false)}
              initial={editing ? { id: editing.id, title: editing.title, visibility: editing.visibility } : undefined}
            />
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 animate-pulse rounded-2xl bg-white/70 dark:bg-slate-800/70" />
          ))}
        </div>
      ) : folders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <FolderKanban className="h-8 w-8" />
          </div>
          <p className="text-lg font-bold text-slate-800 dark:text-slate-200">
            Aún no tienes listas
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Crea tu primera lista para organizar tus cuestionarios públicos favoritos.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((folder) => (
            <QuizFolderCard
              key={folder.id}
              folder={folder}
              onEdit={handleEdit}
              onDelete={() => handleDelete(folder.id, folder.title)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuizFolderCard({
  folder,
  onEdit,
  onDelete,
}: {
  folder: FolderSummary;
  onEdit: (folder: FolderSummary) => void;
  onDelete: () => void;
}) {
  return (
    <FolderCard
      folder={folder}
      showActions
      onEdit={() => onEdit(folder)}
      onDelete={onDelete}
    />
  );
}
