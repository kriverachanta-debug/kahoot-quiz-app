import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, Save, ArrowLeft, RotateCcw } from 'lucide-react';
import {
  createFlashcardSet,
  updateFlashcardSet,
  deleteFlashcardSet,
  addFlashcard,
  updateFlashcard,
  getFlashcardSet,
} from '../lib/api';
import { FlashcardImportExport } from '../components/FlashcardImportExport';
import {
  Flashcard,
  CreateFlashcardSetInput,
} from '../types';

interface FlashcardCardProps {
  card: Flashcard;
  position: number;
  onUpdate: (id: string, front: string, back: string) => void;
  onDelete: (id: string) => void;
  isOwner: boolean;
}

function FlashcardCard({
  card,
  position,
  onUpdate,
  onDelete,
  isOwner,
}: FlashcardCardProps) {
  const [editing, setEditing] = useState(false);
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateFlashcard(card.id, { front, back });
      onUpdate(card.id, front, back);
      setEditing(false);
    } catch (err) {
      alert('No se pudo actualizar la tarjeta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      key={card.id}
      className="flex items-center gap-3 rounded-xl border border-violet-200 bg-white p-3 shadow-sm transition hover:border-violet-400 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-violet-500/60"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-700 dark:text-slate-300 shrink-0">
        {position}
      </div>

      {editing ? (
        <div className="flex-1 min-w-0 space-y-2">
          <input
            value={front}
            onChange={(e) => setFront(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-violet-500"
            placeholder="Frente"
          />
          <input
            value={back}
            onChange={(e) => setBack(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-violet-500"
            placeholder="Atrás"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-3 py-1.5 rounded-xl border border-violet-300 bg-violet-50 text-xs font-bold text-slate-900 transition hover:bg-violet-100 disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
            >
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
            <button
              onClick={() => {
                setFront(card.front);
                setBack(card.back);
                setEditing(false);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-600 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700"
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-w-0">
          <p className="font-bold text-slate-900 dark:text-slate-100 truncation">{card.front}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncation">{card.back}</p>
        </div>
      )}

      {isOwner && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing((prev) => !prev)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
          <button
            onClick={() => onDelete(card.id)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20 dark:hover:text-rose-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export function FlashcardSetEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [importError, setImportError] = useState('');

  const loadSet = useCallback(() => {
    if (!id) return;
    setLoading(true);
    getFlashcardSet(id)
      .then((res) => {
        setTitle(res.set.title);
        setDescription(res.set.description);
        setVisibility(res.set.visibility);
        setCards(res.flashcards.map((c, idx) => ({ ...c, orderIndex: idx })));
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadSet();
  }, [loadSet]);

  const addCard = () => {
    setCards((prev) => [
      ...prev,
      { id: `temp-${Date.now()}`, front: '', back: '', orderIndex: prev.length },
    ]);
  };

  const removeCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const updateCard = (id: string, front: string, back: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, front, back } : c))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload: CreateFlashcardSetInput = {
        title,
        description,
        visibility,
      };

      if (isEditing && id) {
        await updateFlashcardSet(id, payload);

        // Actualizar tarjetas existentes y agregar nuevas
        for (const card of cards) {
          if (card.id.startsWith('temp-')) {
            const res = await addFlashcard(id, { front: card.front, back: card.back });
            // Reemplazar ID temporal con el real
            setCards((prev) =>
              prev.map((c) => (c.id === card.id ? { ...c, id: res.card.id } : c))
            );
          } else {
            await updateFlashcard(card.id, { front: card.front, back: card.back });
          }
        }

        // Eliminar tarjetas que ya no estén (no implementado aquí por simplicidad, se puede agregar)
      } else {
        const res = await createFlashcardSet(payload);
        for (const card of cards) {
          await addFlashcard(res.set.id, { front: card.front, back: card.back });
        }
      }

      navigate('/flashcards');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSet = async () => {
    if (!id) return;
    if (!confirm('¿Eliminar este set de flashcards? Se perderán todas las tarjetas.')) return;
    try {
      await deleteFlashcardSet(id);
      navigate('/flashcards');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Cargando set...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <form onSubmit={handleSave} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">
            {isEditing ? 'Editar set de flashcards' : 'Crear set de flashcards'}
          </h1>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400 bg-emerald-200 px-6 py-3 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
          >
            <Save className="h-4 w-4 text-emerald-900" />
            {saving ? 'Guardando...' : 'Guardar set'}
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Título del set
          </label>
          <input
            type="text"
            required
            minLength={1}
            maxLength={200}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Capitales del mundo"
            className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            Descripción
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe qué aprenderás con este set..."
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
              <GlobeIcon className="h-4 w-4" /> Público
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
              <LockIcon className="h-4 w-4" /> Privado
            </button>
          </div>
        </div>

        {isEditing && id && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleDeleteSet}
              className="text-xs font-bold text-rose-600 hover:underline dark:text-rose-400"
            >
              Eliminar set
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Tarjetas ({cards.length})
            </h2>
            <div className="flex items-center gap-2">
              <FlashcardImportExport
                setId={id || ''}
                title={title}
                flashcards={cards}
                onImport={(nextCards) => {
                  setCards(nextCards);
                  setImportError('');
                }}
                onImportLocal={(nextCards) => {
                  setCards(nextCards);
                  setImportError('');
                }}
                onError={setImportError}
              />
              <button
                type="button"
                onClick={addCard}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-100 px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
              >
                <Plus className="h-4 w-4" /> Añadir tarjeta
              </button>
            </div>
          </div>

          {cards.map((card, idx) => (
            <FlashcardCard
              key={card.id}
              card={card}
              position={idx + 1}
              onUpdate={updateCard}
              onDelete={removeCard}
              isOwner={true}
            />
          ))}

          {cards.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-4">
              Añade al menos una tarjeta para empezar.
            </p>
          )}

          {importError && (
            <div className="rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 mb-4">
              {importError}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-4">
          <Link
            to="/flashcards"
            className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-white px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <ArrowLeft className="h-4 w-4" /> Cancelar
          </Link>
        </div>
      </form>
    </div>
  );
}

function GlobeIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 019-9"
      />
    </svg>
  );
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
      />
    </svg>
  );
}
