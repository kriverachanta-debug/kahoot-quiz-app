import { useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { Flashcard as FlashcardType } from '../types';

interface FlashcardProps {
  card: FlashcardType;
  isFlipped?: boolean;
  onFlip?: () => void;
  className?: string;
}

export function Flashcard({ card, isFlipped = false, onFlip, className }: FlashcardProps) {
  const [localIsFlipped, setLocalIsFlipped] = useState(isFlipped);

  const flipped = isFlipped !== undefined ? isFlipped : localIsFlipped;

  const handleFlip = () => {
    if (onFlip) {
      onFlip();
    } else {
      setLocalIsFlipped((prev) => !prev);
    }
  };

  return (
    <div
      className={`relative w-full max-w-md aspect-[3/4] perspective-1000 cursor-pointer ${className ?? ''}`}
      onClick={handleFlip}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleFlip();
        }
      }}
    >
      {/* Front card */}
      <div
        className={`absolute inset-0 rounded-2xl border border-violet-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900 backface-hidden ${
          flipped ? 'transform rotate-y-180' : ''
        } transition-transform duration-500 ease-in-out`}
      >
        <div className="flex flex-col h-full items-center justify-center">
          <div className="flex items-center justify-between mb-4 w-full">
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 px-3 py-1 text-xs font-bold text-violet-900 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-200">
              <RotateCcw className="h-3 w-3" /> Pregunta
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tarjeta {card.orderIndex + 1}
            </span>
          </div>

          {card.frontImageUrl ? (
            <img
              src={card.frontImageUrl}
              alt="Imagen de la pregunta"
              className="max-h-64 w-auto max-w-full rounded-xl object-contain mb-4 shadow-sm border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 leading-relaxed text-center">
              {card.front || ''}
            </h3>
          )}

          <div className="mt-8 flex items-center justify-center">
            <span className="text-xs text-slate-400 dark:text-slate-500 italic">
              Haz clic para voltear
            </span>
          </div>
        </div>
      </div>

      {/* Back card */}
      <div
        className={`absolute inset-0 rounded-2xl border border-violet-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900 backface-hidden ${
          flipped ? '' : 'transform -rotate-y-180'
        } transition-transform duration-500 ease-in-out`}
        style={{ transform: flipped ? 'rotateY(0deg)' : 'rotateY(-180deg)' }}
      >
        <div className="flex flex-col h-full items-center justify-center">
          <div className="flex items-center justify-between mb-4 w-full">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/20 dark:text-emerald-200">
              <Check className="h-3 w-3" /> Respuesta
            </span>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Tarjeta {card.orderIndex + 1}
            </span>
          </div>

          {card.backImageUrl ? (
            <img
              src={card.backImageUrl}
              alt="Imagen de la respuesta"
              className="max-h-64 w-auto max-w-full rounded-xl object-contain mb-4 shadow-sm border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <h3 className="text-2xl font-black text-slate-900 dark:text-slate-100 leading-relaxed text-center">
              {card.back || ''}
            </h3>
          )}

          <div className="mt-8 flex items-center justify-center">
            <span className="text-xs text-slate-400 dark:text-slate-500 italic">
              Haz clic para volver
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
