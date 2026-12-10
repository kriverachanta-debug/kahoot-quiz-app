import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Flashcard as FlashcardType } from '../types';

interface FlashcardProps {
  card: FlashcardType;
  className?: string;
}

export function Flashcard({ card, className }: FlashcardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const handleFlip = () => {
    setIsFlipped((prev) => !prev);
  };

  return (
    <div
      className={`relative w-full max-w-md aspect-[3/4] perspective-1000 ${className ?? ''}`}
    >
      {/* Front card */}
      <div
        className={`absolute inset-0 rounded-2xl border border-violet-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900 backface-hidden ${
          isFlipped ? 'transform rotate-y-180' : ''
        } transition-transform duration-500 ease-in-out`}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
              <RotateCcw className="h-3 w-3" /> Pregunta
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tarjeta {card.orderIndex + 1}
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-6 leading-relaxed">
            {card.front}
          </h3>
          <button
            onClick={handleFlip}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
          >
            Voltear
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Back card */}
      <div
        className={`absolute inset-0 rounded-2xl border border-violet-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900 backface-hidden ${
          isFlipped ? '' : 'transform -rotate-y-180'
        } transition-transform duration-500 ease-in-out`}
        style={{ transform: isFlipped ? 'rotateY(0deg)' : 'rotateY(-180deg)' }}
      >
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200">
              <Check className="h-3 w-3" /> Respuesta
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tarjeta {card.orderIndex + 1}
            </span>
          </div>
          <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 mb-6 leading-relaxed">
            {card.back}
          </h3>
          <button
            onClick={handleFlip}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
          >
            Volver
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
