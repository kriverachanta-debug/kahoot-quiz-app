import { useState } from 'react';
import { FolderKanban, Lock, Globe, X } from 'lucide-react';
import { createFolder, updateFolder } from '../lib/api';
import { FolderVisibility } from '../types';

interface FolderFormProps {
  onSave: (folder: { id: string; title: string; visibility: FolderVisibility }) => void;
  onClose?: () => void;
  initial?: { id: string; title: string; visibility: FolderVisibility };
}

export function FolderForm({ onSave, onClose, initial }: FolderFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [visibility, setVisibility] = useState<FolderVisibility>(initial?.visibility ?? 'PUBLIC');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isEditing = Boolean(initial);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (isEditing && initial) {
        await updateFolder(initial.id, { title, visibility });
      } else {
        await createFolder({ title, visibility });
      }
      onSave({ id: initial?.id ?? '', title, visibility });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900/90">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
            <FolderKanban className="h-5 w-5" />
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
            {isEditing ? 'Editar lista' : 'Crear nueva lista'}
          </h2>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Título de la lista
          </label>
          <input
            type="text"
            required
            minLength={1}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Mis favoritos de ciencia"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Visibilidad
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setVisibility('PUBLIC')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                visibility === 'PUBLIC'
                  ? 'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Globe className="h-4 w-4" /> Público
            </button>
            <button
              type="button"
              onClick={() => setVisibility('PRIVATE')}
              className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                visibility === 'PRIVATE'
                  ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-100'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Lock className="h-4 w-4" /> Privado
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-2xl border border-emerald-400 bg-emerald-200 py-3.5 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
        >
          {submitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear lista'}
        </button>
      </form>
    </div>
  );
}
