import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User as UserIcon } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { FolderSummary } from '../types';
import { FolderCard } from '../components/FolderCard';

interface ProfilePageProps {
  userId?: string;
}

export function ProfilePage({ userId }: ProfilePageProps) {
  const [owner, setOwner] = useState<{ id: string; username: string } | null>(null);
  const [folders, setFolders] = useState<FolderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    Promise.all([
      apiFetch<{ user: { id: string; username: string } }>(`/api/folders/users/${userId}`),
      apiFetch<{ folders: FolderSummary[] }>(`/api/folders/users/${userId}/folders`),
    ])
      .then(([userRes, foldersRes]) => {
        setOwner(userRes.user);
        setFolders(foldersRes.folders);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [userId]);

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
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="rounded-3xl border border-violet-200 bg-white/90 p-8 text-center shadow-xl dark:border-slate-700 dark:bg-slate-900/90">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-violet-100 text-violet-700 mx-auto mb-4 dark:bg-violet-900/50 dark:text-violet-400">
          <UserIcon className="h-10 w-10" />
        </div>
        <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">{owner.username}</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Perfil público</p>
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">
          Listas públicas
        </h2>
        <Link to="/folders" className="text-sm font-semibold text-violet-600 hover:text-violet-800 dark:text-violet-400 dark:hover:text-violet-300">
          Ver mis listas
        </Link>
      </div>

      {folders.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-violet-300 bg-white/65 p-16 text-center dark:border-slate-600 dark:bg-slate-900/60">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            {owner.username} no tiene listas públicas todavía.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {folders.map((folder) => (
            <FolderCard key={folder.id} folder={folder} />
          ))}
        </div>
      )}
    </div>
  );
}
