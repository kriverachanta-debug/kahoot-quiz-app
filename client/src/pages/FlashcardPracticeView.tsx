import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getFlashcardSet } from '../lib/api';
import { FlashcardSetDetail } from '../types';
import { Flashcard } from '../components/Flashcard';

export function FlashcardPracticeView() {
  const { id } = useParams();
  const [set, setSet] = useState<FlashcardSetDetail['set'] | null>(null);
  const [flashcards, setFlashcards] = useState<FlashcardSetDetail['flashcards']>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSet = useCallback(() => {
    if (!id) return;
    setLoading(true);
    getFlashcardSet(id)
      .then((res) => {
        setSet(res.set);
        setFlashcards(res.flashcards);
        setCurrentIndex(0);
        setShowAnswer(false);
        setError('');
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    loadSet();
  }, [loadSet]);

  const currentCard = flashcards[currentIndex];

  const handleFlip = () => {
    setShowAnswer((prev) => !prev);
  };

  const handleNext = () => {
    setShowAnswer(false);
    if (currentIndex < flashcards.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    } else {
      setCurrentIndex(0);
    }
  };

  const handlePrev = () => {
    setShowAnswer(false);
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    } else {
      setCurrentIndex(flashcards.length - 1);
    }
  };

  if (!id) return <div>Set no especificado.</div>;

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Cargando tarjetas...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-5 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
        <Link to="/" className="inline-flex items-center gap-2 mt-4 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
          <ArrowLeft className="h-4 w-4" /> Volver al inicio
        </Link>
      </div>
    );
  }

  if (!set || flashcards.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="rounded-2xl border border-dashed border-violet-300 bg-white/60 p-16 text-center dark:border-slate-600 dark:bg-slate-800/60">
          <svg className="mx-auto mb-3 h-12 w-12 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
          </svg>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
            Este set no tiene tarjetas todavía.
          </p>
        </div>
        <Link to="/" className="inline-flex items-center gap-2 mt-4 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100">
          <ArrowLeft className="h-4 w-4" /> Volver al inicio
        </Link>
      </div>
    );
  }

  const progressPct = ((currentIndex + 1) / flashcards.length) * 100;

  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <header className="flex items-center justify-between mb-6">
        <Link
          to="/flashcards"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-3 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" /> Volver
        </Link>
        <div className="text-right">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Progreso
          </p>
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {currentIndex + 1} / {flashcards.length}
          </p>
        </div>
      </header>

      <div className="mb-6 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
        <div
          className="h-full bg-gradient-to-r from-violet-400 to-emerald-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="mb-8 flex items-center justify-center min-h-[320px]">
        <Flashcard card={currentCard} isFlipped={showAnswer} onFlip={handleFlip} />
      </div>

      <div className="flex items-center justify-between">
        <button
          onClick={handlePrev}
          disabled={currentIndex === 0 && showAnswer === false}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-medium transition hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:bg-slate-800"
        >
          Anterior
        </button>

        <button
          onClick={handleFlip}
          className="px-6 py-2 rounded-xl border border-violet-300 bg-violet-50 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
        >
          {showAnswer ? 'Ocultar respuesta' : 'Mostrar respuesta'}
        </button>

        <button
          onClick={handleNext}
          disabled={currentIndex === flashcards.length - 1 && showAnswer === false}
          className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 font-medium transition hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:disabled:bg-slate-800"
        >
          Siguiente
        </button>
      </div>

      <div className="mt-6 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          {set.visibility === 'PUBLIC' ? 'Público' : 'Privado'}
        </span>
        <span>
          {flashcards.length} tarjeta{flashcards.length === 1 ? '' : 's'}
        </span>
      </div>
    </div>
  );
}
