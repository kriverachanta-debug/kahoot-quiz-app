import { useRef, useState } from 'react';
import { Download, Upload, FileText } from 'lucide-react';
import { EditableQuestion, EditableOption } from '../types';

interface QuizImportExportProps {
  questions: EditableQuestion[];
  onImport: (nextQuestions: EditableQuestion[]) => void;
  onError?: (message: string) => void;
}

const VALID_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'MATCHING'] as const;

function isEditableOption(value: unknown): value is EditableOption {
  if (!value || typeof value !== 'object') return false;
  const o = value as Record<string, unknown>;
  return (
    typeof o.text === 'string' &&
    typeof o.isCorrect === 'boolean' &&
    typeof o.matchPairText === 'string'
  );
}

function parseImportedQuestion(raw: unknown): EditableQuestion | null {
  if (!raw || typeof raw !== 'object') return null;
  const q = raw as Record<string, unknown>;

  const type = q.type;
  if (!VALID_TYPES.includes(type as any)) return null;
  if (typeof q.prompt !== 'string' || q.prompt.trim().length === 0) return null;

  const timeLimitSec = typeof q.timeLimitSec === 'number' ? q.timeLimitSec : 20;
  const basePoints = typeof q.basePoints === 'number' ? q.basePoints : 1000;
  const imageUrl =
    typeof q.imageUrl === 'string' ? (q.imageUrl || null) : null;

  const rawOptions = q.options;
  if (!Array.isArray(rawOptions) || rawOptions.length < 2) return null;

  const options: EditableOption[] = rawOptions.map((opt) => {
    if (!isEditableOption(opt)) {
      return { text: '', isCorrect: false, matchPairText: '' };
    }
    return opt;
  });

  // Validaciones mínimas por tipo
  if (type === 'SINGLE_CHOICE') {
    const correctCount = options.filter((o) => o.isCorrect).length;
    if (correctCount !== 1) return null;
  } else if (type === 'MULTIPLE_CHOICE') {
    const correctCount = options.filter((o) => o.isCorrect).length;
    if (correctCount < 1) return null;
  } else if (type === 'MATCHING') {
    const hasEmptyPair = options.some(
      (o) => !o.text.trim() || !o.matchPairText.trim()
    );
    if (hasEmptyPair) return null;
  }

  return {
    type: type as EditableQuestion['type'],
    prompt: q.prompt.trim(),
    imageUrl,
    timeLimitSec: Math.max(5, Math.min(180, timeLimitSec)),
    basePoints: Math.max(100, Math.min(5000, basePoints)),
    options,
  };
}

export function QuizImportExport({
  questions,
  onImport,
  onError,
}: QuizImportExportProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const handleExport = () => {
    const payload = JSON.stringify(questions, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `preguntas-quiz-${Date.now()}.json`;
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

        if (!Array.isArray(parsed) || parsed.length === 0) {
          throw new Error('El archivo debe contener un array de preguntas.');
        }

        const nextQuestions: EditableQuestion[] = [];
        for (const item of parsed) {
          const question = parseImportedQuestion(item);
          if (!question) {
            throw new Error('Una o más preguntas tienen un formato inválido.');
          }
          nextQuestions.push(question);
        }

        // Si ya hay preguntas, pedir confirmación para reemplazar
        if (questions.length > 0) {
          if (
            !window.confirm(
              `Esto reemplazará las ${questions.length} pregunta(s) actual(es) por ${nextQuestions.length} importada(s). ¿Continuar?`
            )
          ) {
            setImporting(false);
            return;
          }
        }

        onImport(nextQuestions);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'No se pudo importar el archivo.';
        onError?.(message);
      } finally {
        setImporting(false);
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
        title="Exportar preguntas a archivo"
        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-300 dark:hover:bg-emerald-500/30"
      >
        <Download className="h-3.5 w-3.5" /> Exportar preguntas
      </button>

      <button
        type="button"
        onClick={handleImportClick}
        title="Importar preguntas desde archivo"
        className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-300 dark:hover:bg-violet-500/30"
      >
        <Upload className="h-3.5 w-3.5" /> Importar preguntas
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".json,.txt"
        className="hidden"
        onChange={handleFileChange}
      />

      {importing && (
        <span className="text-xs text-slate-500 dark:text-slate-400 italic">
          Importando…
        </span>
      )}

      <span className="text-[10px] text-slate-400 dark:text-slate-500">
        <FileText className="h-3 w-3 mr-1 inline" /> .json o .txt
      </span>
    </div>
  );
}
