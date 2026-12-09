import { useNavigate } from 'react-router-dom';
import { FolderKanban, Lock, Globe, Play, User as UserIcon } from 'lucide-react';
import { FolderSummary } from '../types';

interface FolderCardProps {
  folder: FolderSummary;
  onEdit?: () => void;
  onDelete?: () => void;
  showActions?: boolean;
}

export function FolderCard({
  folder,
  onEdit,
  onDelete,
  showActions = false,
}: FolderCardProps) {
  const navigate = useNavigate();

  const isPublic = folder.visibility === 'PUBLIC';

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-violet-200 bg-white/85 shadow-md shadow-violet-100/60 transition hover:border-violet-400 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900/85 dark:hover:border-violet-500/60">
      <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-violet-200 via-rose-100 to-amber-100 dark:from-slate-800 dark:via-slate-800 dark:to-slate-700">
        <div className="text-center space-y-2">
          <FolderKanban className="mx-auto h-12 w-12 text-violet-500/70 dark:text-violet-400/70" />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
            {isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            {isPublic ? 'Público' : 'Privado'}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 mb-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-200">
            <UserIcon className="h-3 w-3 text-slate-700 dark:text-slate-300" />
            {folder.owner?.username || 'Desconocido'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-100">
            {folder.quizCount}{' '}
            {folder.quizCount === 1 ? 'quiz' : 'quizzes'}
          </span>
        </div>

        <h3 className="mt-1 text-lg font-extrabold text-slate-900 dark:text-slate-100">
          {folder.title}
        </h3>

        <div className="mt-auto pt-4 border-t border-slate-200 dark:border-slate-700">
          <button
            onClick={() => navigate(`/folders/${folder.id}`)}
            className="inline-flex items-center justify-center gap-2 w-full rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
          >
            <Play className="h-4 w-4 text-violet-700 dark:text-violet-400" />
            Abrir lista
          </button>
        </div>
      </div>

      {showActions && onEdit && onDelete && (
        <div className="flex justify-end gap-2 p-3 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            onClick={onEdit}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Editar
          </button>
          <button
            onClick={onDelete}
            className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 transition hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
          >
            Eliminar
          </button>
        </div>
      )}
    </article>
  );
}
