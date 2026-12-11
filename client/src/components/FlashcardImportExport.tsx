import { useRef, useState } from 'react';
import { Download, Upload, FileText } from 'lucide-react';
import { Flashcard } from '../types';
import { importFlashcards } from '../lib/api';

interface FlashcardImportExportProps {
  setId: string;
  title: string;
  flashcards: Flashcard[];
  onImport: (nextCards: Flashcard[]) => void;
  onImportLocal?: (nextCards: Flashcard[]) => void;
  onError?: (message: string) => void;
}

function isFlashcard(value: unknown): value is Flashcard {
  if (!value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.front === 'string' &&
    typeof c.back === 'string' &&
    (c.frontImageUrl === undefined || typeof c.frontImageUrl === 'string') &&
    (c.backImageUrl === undefined || typeof c.backImageUrl === 'string')
  );
}

function parseImportedFlashcards(raw: unknown): Flashcard[] | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const items = Array.isArray(data.flashcards) ? data.flashcards : Array.isArray(data) ? data : null;
  if (!items || items.length === 0) return null;

  const cards: Flashcard[] = [];
  for (let i = 0; i < items.length; i++) {
    if (!isFlashcard(items[i])) return null;
    cards.push({
      id: `import-${Date.now()}-${i}`,
      front: items[i].front.trim(),
      back: items[i].back.trim(),
      frontImageUrl: items[i].frontImageUrl ?? null,
      backImageUrl: items[i].backImageUrl ?? null,
      orderIndex: i,
    });
  }
  return cards.length > 0 ? cards : null;
}

export function FlashcardImportExport({
  setId,
  title,
  flashcards,
  onImport,
  onImportLocal,
  onError,
}: FlashcardImportExportProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const hasSetId = Boolean(setId && setId.trim().length > 0);

  const handleExport = () => {
    const payload = JSON.stringify(
      {
        title,
        description: '',
        visibility: 'PUBLIC',
        flashcards: flashcards.map((c) => ({ front: c.front, back: c.back })),
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flashcards-${title.replace(/[^a-z0-9]/gi, '_')}-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportClick = () => {
    if (inputRef.current) inputRef.current.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.(json|txt)$/i)) {
      onError?.('Solo se permiten archivos .json o .txt.');
      return;
    }

    setImporting(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = ev.target?.result as string;
        const parsed = JSON.parse(text);
        const nextCards = parseImportedFlashcards(parsed);
        if (!nextCards) {
          throw new Error('Una o más tarjetas tienen un formato inválido.');
        }

        if (flashcards.length > 0) {
          if (
            !window.confirm(
              `Esto reemplazará las ${flashcards.length} tarjeta(s) actual(es) por ${nextCards.length} importada(s). ¿Continuar?`
            )
          ) {
            setImporting(false);
            return;
          }
        }

        // Si no hay setId (set nuevo no guardado), importar localmente
        if (!hasSetId) {
          if (onImportLocal) {
            onImportLocal(nextCards);
            setImporting(false);
            if (inputRef.current) inputRef.current.value = '';
          }
          return;
        }

        setImporting(true);
        importFlashcards(
          setId,
          nextCards.map((c) => ({
            front: c.front,
            back: c.back,
            frontImageUrl: c.frontImageUrl,
            backImageUrl: c.backImageUrl,
          }))
        )
          .then((res) => {
            if (res.ok) {
              onImport(nextCards);
              onError?.('');
            } else {
              throw new Error(res.message || 'No se pudieron importar las tarjetas.');
            }
          })
          .catch((err) => {
            onError?.(err instanceof Error ? err.message : 'No se pudo importar el archivo.');
          })
          .finally(() => {
            setImporting(false);
            if (inputRef.current) inputRef.current.value = '';
          });
      } catch (err) {
        setImporting(false);
        onError?.(err instanceof Error ? err.message : 'No se pudo importar el archivo.');
        if (inputRef.current) inputRef.current.value = '';
      }
    };
    reader.onerror = () => {
      setImporting(false);
      onError?.('No se pudo leer el archivo.');
      if (inputRef.current) inputRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={handleExport}
        title="Exportar tarjetas a archivo"
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
      >
        <Download className="h-3.5 w-3.5" /> Exportar tarjetas
      </button>

      <button
        type="button"
        onClick={handleImportClick}
        title="Importar tarjetas desde archivo"
        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-300 dark:hover:bg-violet-500/30"
      >
        <Upload className="h-3.5 w-3.5" /> Importar tarjetas
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".json,.txt"
        className="hidden"
        onChange={handleFileChange}
      />

      {importing && (
        <span className="text-xs text-slate-500 dark:text-slate-400 italic">Importando…</span>
      )}

      <span className="text-[10px] text-slate-400 dark:text-slate-500">
        <FileText className="h-3 w-3 mr-1 inline" /> .json o .txt
      </span>

      {!hasSetId && (
        <span className="text-[10px] text-amber-500 dark:text-amber-400 ml-2">
          (Se guardarán al crear el set)
        </span>
      )}
    </div>
  );
}
