import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Link2, Lock, Sparkles, XCircle } from 'lucide-react';
import { AnswerEvaluation, PlayerQuestion } from '../types';
import {
  getTickIntervalMs,
  playClockTick,
  playFailureSound,
  playSuccessSound,
} from '../lib/soundEffects';

const OPTION_STYLES = [
  { card: 'bg-rose-100 border-rose-300 hover:bg-rose-200/80 dark:bg-rose-500/15 dark:border-rose-500/40 dark:hover:bg-rose-500/25', badgeBg: 'bg-rose-300 text-rose-950', badge: '▲' },
  { card: 'bg-sky-100 border-sky-300 hover:bg-sky-200/80 dark:bg-sky-500/15 dark:border-sky-500/40 dark:hover:bg-sky-500/25', badgeBg: 'bg-sky-300 text-sky-950', badge: '◆' },
  { card: 'bg-amber-100 border-amber-300 hover:bg-amber-200/80 dark:bg-amber-500/15 dark:border-amber-500/40 dark:hover:bg-amber-500/25', badgeBg: 'bg-amber-300 text-amber-950', badge: '●' },
  { card: 'bg-emerald-100 border-emerald-300 hover:bg-emerald-200/80 dark:bg-emerald-500/15 dark:border-emerald-500/40 dark:hover:bg-emerald-500/25', badgeBg: 'bg-emerald-300 text-emerald-950', badge: '■' },
  { card: 'bg-violet-100 border-violet-300 hover:bg-violet-200/80 dark:bg-violet-500/15 dark:border-violet-500/40 dark:hover:bg-violet-500/25', badgeBg: 'bg-violet-300 text-violet-950', badge: '★' },
  { card: 'bg-pink-100 border-pink-300 hover:bg-pink-200/80 dark:bg-pink-500/15 dark:border-pink-500/40 dark:hover:bg-pink-500/25', badgeBg: 'bg-pink-300 text-pink-950', badge: '✦' },
];

const PAIR_BADGES = [
  'bg-rose-300 text-rose-950',
  'bg-sky-300 text-sky-950',
  'bg-amber-300 text-amber-950',
  'bg-emerald-300 text-emerald-950',
  'bg-violet-300 text-violet-950',
  'bg-pink-300 text-pink-950',
];

interface QuestionInteractiveViewProps {
  question: PlayerQuestion;
  questionIndex: number;
  totalQuestions: number;
  endsAtMs: number;
  evaluation: AnswerEvaluation | null;
  submitting: boolean;
  onSubmit: (payload: {
    timedOut?: boolean;
    selectedOptionIds?: string[];
    matches?: Array<{ optionId: string; matchedText: string }>;
  }) => void;
}

export function QuestionInteractiveView({
  question,
  questionIndex,
  totalQuestions,
  endsAtMs,
  evaluation,
  submitting,
  onSubmit,
}: QuestionInteractiveViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeLeftId, setActiveLeftId] = useState<string | null>(null);
  const [matchesMap, setMatchesMap] = useState<Record<string, string>>({});
  const timeoutTriggeredRef = useRef(false);
  const playedEvalQuestionIdRef = useRef<string | null>(null);

  const locked = Boolean(evaluation) || submitting;

  // Reset local selection state when question changes
  useEffect(() => {
    setSelectedIds([]);
    setActiveLeftId(null);
    setMatchesMap({});
    timeoutTriggeredRef.current = false;
    playedEvalQuestionIdRef.current = null;
    setNowMs(Date.now());
  }, [question.id]);

  // Smooth countdown interval
  useEffect(() => {
    if (evaluation) return;
    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= endsAtMs && !timeoutTriggeredRef.current && !submitting) {
        timeoutTriggeredRef.current = true;
        onSubmit({ timedOut: true });
      }
    }, 80);

    return () => clearInterval(interval);
  }, [endsAtMs, evaluation, submitting, onSubmit]);

  // Accelerating clock tic-tac sound while timer is running
  useEffect(() => {
    if (evaluation || submitting) return;

    let stopped = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let isTac = false;
    const totalDurationMs = Math.max(1000, question.timeLimitSec * 1000);

    const scheduleNextTick = () => {
      if (stopped) return;
      const remaining = endsAtMs - Date.now();
      if (remaining <= 0) return;

      const urgency = Math.max(0, Math.min(1, 1 - remaining / totalDurationMs));
      playClockTick(isTac, urgency);
      isTac = !isTac;

      const nextInterval = getTickIntervalMs(remaining);
      timeoutId = setTimeout(scheduleNextTick, nextInterval);
    };

    // Start first tick right away
    timeoutId = setTimeout(scheduleNextTick, 120);

    return () => {
      stopped = true;
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [question.id, question.timeLimitSec, endsAtMs, evaluation, submitting]);

  // Success / failure sound effect once per evaluated question
  useEffect(() => {
    if (!evaluation) return;
    if (playedEvalQuestionIdRef.current === question.id) return;
    playedEvalQuestionIdRef.current = question.id;

    if (evaluation.isCorrect) {
      playSuccessSound(false);
    } else if (evaluation.isPartial) {
      playSuccessSound(true);
    } else {
      playFailureSound();
    }
  }, [evaluation, question.id]);

  const remainingMs = Math.max(0, endsAtMs - nowMs);
  const totalMs = Math.max(1000, question.timeLimitSec * 1000);
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  const remainingSec = Math.ceil(remainingMs / 1000);

  const pairIndexByOptionId = useMemo(() => {
    const map: Record<string, number> = {};
    question.options.forEach((opt, i) => {
      map[opt.id] = i;
    });
    return map;
  }, [question.options]);

  const handleSingleClick = (optionId: string) => {
    if (locked) return;
    setSelectedIds([optionId]);
    onSubmit({ selectedOptionIds: [optionId] });
  };

  const handleMultiToggle = (optionId: string) => {
    if (locked) return;
    setSelectedIds((prev) =>
      prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId]
    );
  };

  const handleMultiSubmit = () => {
    if (locked || selectedIds.length === 0) return;
    onSubmit({ selectedOptionIds: selectedIds });
  };

  const handleLeftClick = (optionId: string) => {
    if (locked) return;
    setActiveLeftId((prev) => (prev === optionId ? null : optionId));
  };

  const handleRightClick = (rightText: string) => {
    if (locked || !activeLeftId) return;

    setMatchesMap((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(next)) {
        if (v === rightText) {
          delete next[k];
        }
      }
      next[activeLeftId] = rightText;
      return next;
    });
    setActiveLeftId(null);
  };

  const handleClearPair = (optionId: string) => {
    if (locked) return;
    setMatchesMap((prev) => {
      const next = { ...prev };
      delete next[optionId];
      return next;
    });
  };

  const handleMatchingSubmit = () => {
    if (locked) return;
    const matches = Object.entries(matchesMap).map(([optionId, matchedText]) => ({
      optionId,
      matchedText,
    }));
    if (matches.length === 0) return;
    onSubmit({ matches });
  };

  const typeLabel =
    question.type === 'SINGLE_CHOICE'
      ? 'Marca la opción correcta'
      : question.type === 'MULTIPLE_CHOICE'
        ? 'Opción múltiple (puede haber varias)'
        : 'Enlaza cada respuesta con su pareja';

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6">
      {/* Top progress & timer */}
      <div className="rounded-2xl border border-violet-200 bg-white/85 p-4 shadow-sm backdrop-blur-sm dark:border-slate-700 dark:bg-slate-900/85">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-lg bg-violet-100 px-2.5 py-1 text-xs font-extrabold text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">
              Pregunta {questionIndex + 1} / {totalQuestions}
            </span>
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {typeLabel}
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-extrabold ${
              remainingSec <= 5 && !evaluation
                ? 'animate-pulse bg-rose-200 text-rose-900 dark:bg-rose-500/25 dark:text-rose-100'
                : 'bg-sky-100 text-slate-900 dark:bg-sky-500/20 dark:text-sky-100'
            }`}
          >
            <Clock className="h-4 w-4" />
            <span>{evaluation ? 'Respondido' : `${remainingSec}s`}</span>
          </div>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
          <div
            className={`h-full transition-all duration-100 ${
              pct > 50 ? 'bg-emerald-400' : pct > 25 ? 'bg-amber-400' : 'bg-rose-500'
            }`}
            style={{ width: `${evaluation ? 0 : pct}%` }}
          />
        </div>
      </div>

      {/* Question Prompt */}
      <div className="rounded-3xl border border-violet-200 bg-gradient-to-br from-white via-violet-50/70 to-sky-50/80 p-6 text-center shadow-md sm:p-8 dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
        <h2 className="text-base font-extrabold leading-snug text-slate-900 sm:text-lg md:text-xl dark:text-slate-100">
          {question.prompt}
        </h2>
        {question.imageUrl && (
          <img
            src={question.imageUrl}
            alt={question.prompt}
            className="mx-auto mt-5 max-h-72 w-auto max-w-full rounded-2xl border border-violet-200 object-contain shadow-sm dark:border-slate-600"
          />
        )}
      </div>

      {/* Feedback Banner when locked / answered */}
      {evaluation && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm ${
            evaluation.isCorrect
              ? 'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100'
              : evaluation.isPartial
                ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-100'
                : 'border-rose-400 bg-rose-100 text-rose-950 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-100'
          }`}
        >
          <div className="flex items-center gap-3">
            {evaluation.isCorrect ? (
              <Sparkles className="h-6 w-6 text-emerald-700 dark:text-emerald-300" />
            ) : evaluation.isPartial ? (
              <Check className="h-6 w-6 text-amber-700 dark:text-amber-300" />
            ) : (
              <XCircle className="h-6 w-6 text-rose-700 dark:text-rose-300" />
            )}
            <div>
              <p className="text-base font-extrabold">
                {evaluation.timedOut
                  ? '¡Tiempo agotado! Respuesta equivocada'
                  : evaluation.isCorrect
                    ? '¡Respuesta correcta!'
                    : evaluation.isPartial
                      ? `¡Acierto parcial (${Math.round(evaluation.ratio * 100)}%)!`
                      : 'Respuesta incorrecta'}
              </p>
              <p className="flex items-center gap-1 text-xs font-semibold opacity-80">
                <Lock className="h-3.5 w-3.5" />
                Respuesta bloqueada (no puede modificarse)
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/80 px-4 py-2 text-right shadow-sm dark:bg-slate-900/70">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Puntos
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-slate-100">+{evaluation.score}</span>
          </div>
        </div>
      )}

      {/* Question Type UI */}
      {question.type === 'SINGLE_CHOICE' && (
        <div className="grid gap-3.5 sm:grid-cols-2">
          {question.options.map((opt, idx) => {
            const style = OPTION_STYLES[idx % OPTION_STYLES.length];
            const isSelected = selectedIds.includes(opt.id);
            const isRightAnswer = evaluation?.correctOptionIds.includes(opt.id);

            let stateClass = `${style.card} hover:scale-[1.01]`;
            if (evaluation) {
              if (isRightAnswer) {
                stateClass = 'bg-emerald-200 border-emerald-500 ring-4 ring-emerald-400/60 dark:bg-emerald-500/25 dark:border-emerald-400 dark:ring-emerald-500/50';
              } else if (isSelected && !isRightAnswer) {
                stateClass = 'bg-rose-200 border-rose-500 ring-4 ring-rose-400/60 opacity-85 dark:bg-rose-500/25 dark:border-rose-400 dark:ring-rose-500/50';
              } else {
                stateClass = `${style.card} opacity-50`;
              }
            }

            return (
              <button
                key={opt.id}
                disabled={locked}
                onClick={() => handleSingleClick(opt.id)}
                className={`group flex items-center gap-4 rounded-2xl border p-5 text-left text-slate-900 shadow-sm transition disabled:cursor-not-allowed dark:text-slate-100 ${stateClass}`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-black ${style.badgeBg}`}
                >
                  {style.badge}
                </span>
                <span className="flex-1 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{opt.text}</span>
                {evaluation && isRightAnswer && (
                  <Check className="h-6 w-6 shrink-0 text-emerald-800 dark:text-emerald-300" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {question.type === 'MULTIPLE_CHOICE' && (
        <div className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            {question.options.map((opt, idx) => {
              const style = OPTION_STYLES[idx % OPTION_STYLES.length];
              const isSelected = selectedIds.includes(opt.id);
              const isRightAnswer = evaluation?.correctOptionIds.includes(opt.id);

              let stateClass = isSelected
                ? `${style.card} ring-4 ring-violet-400 border-violet-500`
                : style.card;

              if (evaluation) {
                if (isRightAnswer) {
                  stateClass = 'bg-emerald-200 border-emerald-500 ring-4 ring-emerald-400/60 dark:bg-emerald-500/25 dark:border-emerald-400 dark:ring-emerald-500/50';
                } else if (isSelected) {
                  stateClass = 'bg-rose-200 border-rose-500 ring-4 ring-rose-400/60 opacity-85 dark:bg-rose-500/25 dark:border-rose-400 dark:ring-rose-500/50';
                } else {
                  stateClass = `${style.card} opacity-50`;
                }
              }

              return (
                <button
                  key={opt.id}
                  disabled={locked}
                  onClick={() => handleMultiToggle(opt.id)}
                  className={`flex items-center gap-4 rounded-2xl border p-5 text-left text-slate-900 shadow-sm transition disabled:cursor-not-allowed dark:text-slate-100 ${stateClass}`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 ${
                      isSelected
                        ? 'border-violet-700 bg-violet-600 text-white dark:border-violet-400'
                        : 'border-slate-500/60 bg-white/70 dark:border-slate-400/60 dark:bg-slate-900/50'
                    }`}
                  >
                    {isSelected && <Check className="h-4 w-4 stroke-[3]" />}
                  </span>
                  <span className="flex-1 text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{opt.text}</span>
                  {evaluation && isRightAnswer && (
                    <span className="rounded-md bg-emerald-700 px-2 py-0.5 text-xs font-bold text-white">
                      Correcta
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {!evaluation && (
            <div className="flex justify-end">
              <button
                disabled={locked || selectedIds.length === 0}
                onClick={handleMultiSubmit}
                className="rounded-2xl border border-violet-300 bg-violet-200 px-7 py-3.5 text-base font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-45 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
              >
                Confirmar selección ({selectedIds.length})
              </button>
            </div>
          )}
        </div>
      )}

      {question.type === 'MATCHING' && (
        <div className="space-y-4">
          {!evaluation && (
            <p className="text-center text-sm font-medium text-slate-700 dark:text-slate-300">
              <Link2 className="mr-1.5 inline h-4 w-4 text-violet-700 dark:text-violet-400" />
              Haz clic en un elemento de la <strong>izquierda</strong> y luego en su pareja de la{' '}
              <strong>derecha</strong>.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {/* Left Column */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Columna A</p>
              {question.options.map((opt, idx) => {
                const isActive = activeLeftId === opt.id;
                const pairedRight = matchesMap[opt.id];
                const badgeClass = PAIR_BADGES[idx % PAIR_BADGES.length];

                return (
                  <div
                    key={opt.id}
                    onClick={() => handleLeftClick(opt.id)}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 transition ${
                      isActive
                        ? 'border-violet-500 bg-violet-100 ring-2 ring-violet-400 dark:border-violet-400 dark:bg-violet-500/25 dark:ring-violet-500/50'
                        : pairedRight
                          ? 'border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/15'
                          : 'border-slate-200 bg-white/90 hover:border-violet-300 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:border-violet-500/60'
                    } ${locked ? 'cursor-not-allowed opacity-90' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black ${badgeClass}`}
                      >
                        {idx + 1}
                      </span>
                      <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{opt.text}</span>
                    </div>

                    {pairedRight && (
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg bg-violet-100 px-2.5 py-1 text-xs font-bold text-slate-800 dark:bg-violet-500/25 dark:text-violet-100">
                          → {pairedRight}
                        </span>
                        {!locked && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClearPair(opt.id);
                            }}
                            className="rounded-md px-1.5 py-0.5 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:text-rose-300 dark:hover:bg-rose-500/20"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Right Column */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">Columna B</p>
              {(question.rightOptions ?? []).map((rightText) => {
                const pairedLeftEntry = Object.entries(matchesMap).find(
                  ([, val]) => val === rightText
                );
                const pairedLeftId = pairedLeftEntry?.[0];
                const leftIdx = pairedLeftId ? pairIndexByOptionId[pairedLeftId] : -1;
                const badgeClass =
                  leftIdx >= 0
                    ? PAIR_BADGES[leftIdx % PAIR_BADGES.length]
                    : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300';

                return (
                  <button
                    key={rightText}
                    type="button"
                    disabled={locked}
                    onClick={() => handleRightClick(rightText)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed ${
                      pairedLeftId
                        ? 'border-sky-300 bg-sky-50 dark:border-sky-500/40 dark:bg-sky-500/15'
                        : activeLeftId
                          ? 'border-emerald-400 bg-emerald-50 hover:bg-emerald-100 dark:border-emerald-500/50 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25'
                          : 'border-slate-200 bg-white/90 dark:border-slate-700 dark:bg-slate-800/60'
                    }`}
                  >
                    <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">{rightText}</span>
                    <span
                      className={`flex h-7 min-w-7 items-center justify-center rounded-lg px-2 text-xs font-black ${badgeClass}`}
                    >
                      {leftIdx >= 0 ? `#${leftIdx + 1}` : '?'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {evaluation && evaluation.correctPairs.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white/90 p-4 dark:border-slate-700 dark:bg-slate-800/60">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Parejas correctas:
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {evaluation.correctPairs.map((cp) => {
                  const userVal = matchesMap[cp.optionId];
                  const hit = userVal === cp.matchPairText;
                  return (
                    <div
                      key={cp.optionId}
                      className={`flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold ${
                        hit
                          ? 'bg-emerald-100 text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-100'
                          : 'bg-rose-100 text-rose-950 dark:bg-rose-500/20 dark:text-rose-100'
                      }`}
                    >
                      <span>
                        {cp.text} ↔ {cp.matchPairText}
                      </span>
                      {hit ? <Check className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!evaluation && (
            <div className="flex justify-end">
              <button
                disabled={locked || Object.keys(matchesMap).length === 0}
                onClick={handleMatchingSubmit}
                className="rounded-2xl border border-violet-300 bg-violet-200 px-7 py-3.5 text-base font-extrabold text-slate-900 shadow-sm transition hover:bg-violet-300 disabled:cursor-not-allowed disabled:opacity-45 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
              >
                Confirmar enlaces ({Object.keys(matchesMap).length}/{question.options.length})
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
