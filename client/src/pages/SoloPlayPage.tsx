import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Home, RotateCcw, Trophy, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AnswerEvaluation, PlayerQuestion } from '../types';
import { QuestionInteractiveView } from '../components/QuestionInteractiveView';
import { AnimatedScore } from '../components/AnimatedScore';

interface SoloSummaryItem {
  questionId: string;
  prompt: string;
  type: string;
  score: number;
  ratio: number;
  isCorrect: boolean;
  isPartial: boolean;
  timedOut: boolean;
}

interface SoloSummary {
  attemptId: string;
  quizTitle: string;
  totalScore: number;
  correctCount: number;
  totalQuestions: number;
  breakdown: SoloSummaryItem[];
}

export function SoloPlayPage() {
  const { quizId } = useParams();

  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState('');
  const [question, setQuestion] = useState<PlayerQuestion | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(0);
  const [endsAtMs, setEndsAtMs] = useState(0);

  const [prevScore, setPrevScore] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [evaluation, setEvaluation] = useState<AnswerEvaluation | null>(null);
  const [isLastQuestion, setIsLastQuestion] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  const [summary, setSummary] = useState<SoloSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const startSolo = useCallback(() => {
    if (!quizId) return;
    setLoading(true);
    setError('');
    setSummary(null);
    setEvaluation(null);
    setPrevScore(0);
    setTotalScore(0);

    apiFetch<{
      attemptId: string;
      quiz: { title: string };
      totalQuestions: number;
      currentIndex: number;
      question: PlayerQuestion;
    }>('/api/solo/start', {
      method: 'POST',
      body: JSON.stringify({ quizId }),
    })
      .then((res) => {
        setAttemptId(res.attemptId);
        setQuizTitle(res.quiz.title);
        setTotalQuestions(res.totalQuestions);
        setQuestionIndex(res.currentIndex);
        setQuestion(res.question);
        setEndsAtMs(Date.now() + res.question.timeLimitSec * 1000);
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [quizId]);

  useEffect(() => {
    startSolo();
  }, [startSolo]);

  const handleAnswer = useCallback(
    async (payload: {
      timedOut?: boolean;
      selectedOptionIds?: string[];
      matches?: Array<{ optionId: string; matchedText: string }>;
    }) => {
      if (!attemptId || !question || evaluation || submitting) return;
      setSubmitting(true);
      try {
        const res = await apiFetch<{
          evaluation: AnswerEvaluation;
          totalScore: number;
          isLastQuestion: boolean;
        }>(`/api/solo/${attemptId}/answer`, {
          method: 'POST',
          body: JSON.stringify({
            questionId: question.id,
            ...payload,
          }),
        });
        setEvaluation(res.evaluation);
        setPrevScore(totalScore);
        setTotalScore(res.totalScore);
        setIsLastQuestion(res.isLastQuestion);
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setSubmitting(false);
      }
    },
    [attemptId, question, evaluation, submitting, totalScore]
  );

  const handleNext = async () => {
    if (!attemptId || advancing) return;
    setAdvancing(true);
    try {
      const res = await apiFetch<{
        finished: boolean;
        currentIndex?: number;
        totalQuestions?: number;
        question?: PlayerQuestion;
        summary?: SoloSummary;
      }>(`/api/solo/${attemptId}/next`, {
        method: 'POST',
      });

      if (res.finished && res.summary) {
        setSummary(res.summary);
        setQuestion(null);
      } else if (res.question) {
        setEvaluation(null);
        setQuestionIndex(res.currentIndex ?? 0);
        setTotalQuestions(res.totalQuestions ?? totalQuestions);
        setQuestion(res.question);
        setEndsAtMs(Date.now() + res.question.timeLimitSec * 1000);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setAdvancing(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center font-medium text-slate-600 dark:text-slate-400">
        Preparando partida en solitario...
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 text-center">
        <div className="rounded-2xl border border-rose-300 bg-rose-100 p-5 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
          {error}
        </div>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2 text-sm font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        >
          <Home className="h-4 w-4" /> Volver al inicio
        </Link>
      </div>
    );
  }

  if (summary) {
    return (
      <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <div className="rounded-3xl border border-violet-200 bg-gradient-to-b from-amber-50 via-white to-rose-50 p-8 text-center shadow-xl dark:border-slate-700 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900 dark:shadow-black/40">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-200 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200">
            <Trophy className="h-9 w-9" />
          </div>
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">{summary.quizTitle}</h1>
          <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">Resultado en modo Solitario</p>

          <div className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-violet-200 bg-white/80 p-5 dark:border-slate-700 dark:bg-slate-800/70">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Puntaje Total
              </span>
              <p className="mt-1 text-3xl font-black text-amber-700 dark:text-amber-400">
                <AnimatedScore from={0} to={summary.totalScore} durationMs={1200} /> pts
              </p>
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Aciertos exactos
              </span>
              <p className="mt-1 text-3xl font-black text-emerald-700 dark:text-emerald-400">
                {summary.correctCount} / {summary.totalQuestions}
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5 text-left">
            {summary.breakdown.map((item, idx) => (
              <div
                key={item.questionId}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/90 px-4 py-3 text-sm dark:border-slate-700 dark:bg-slate-800/70"
              >
                <div className="flex items-center gap-3">
                  {item.isCorrect ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : item.isPartial ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <XCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                  )}
                  <div>
                    <p className="font-bold text-slate-900 dark:text-slate-100">
                      {idx + 1}. {item.prompt}
                    </p>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                      {item.timedOut
                        ? 'Tiempo agotado (equivocada)'
                        : item.isCorrect
                          ? 'Correcta'
                          : item.isPartial
                            ? `Parcial (${Math.round(item.ratio * 100)}%)`
                            : 'Incorrecta'}
                    </p>
                  </div>
                </div>
                <span className="font-black text-slate-900 dark:text-slate-100">+{item.score} pts</span>
              </div>
            ))}
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button
              onClick={startSolo}
              className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-5 py-3 text-sm font-extrabold text-slate-900 transition hover:bg-violet-300 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
            >
              <RotateCcw className="h-4 w-4" /> Jugar de nuevo
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-extrabold text-slate-900 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Home className="h-4 w-4" /> Menú principal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Modo Solitario
          </span>
          <h1 className="text-xl font-black text-slate-900 dark:text-slate-100">{quizTitle}</h1>
        </div>

        <div className="flex items-center gap-3">
          {evaluation && (
            <button
              disabled={advancing}
              onClick={handleNext}
              className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-5 py-2.5 text-sm font-black text-slate-900 shadow-sm transition hover:bg-violet-300 disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
            >
              {isLastQuestion ? 'Ver resumen final' : 'Siguiente pregunta'}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          <div className="rounded-2xl border border-violet-200 bg-white/85 px-4 py-2 text-right shadow-sm dark:border-slate-700 dark:bg-slate-900/85">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Puntaje acumulado
            </span>
            <AnimatedScore
              from={prevScore}
              to={totalScore}
              durationMs={800}
              className="text-xl font-black text-amber-700 dark:text-amber-400"
            />
            <span className="ml-1 text-xs font-bold text-slate-600 dark:text-slate-400">pts</span>
          </div>
        </div>
      </div>

      {question && (
        <QuestionInteractiveView
          question={question}
          questionIndex={questionIndex}
          totalQuestions={totalQuestions}
          endsAtMs={endsAtMs}
          evaluation={evaluation}
          submitting={submitting}
          onSubmit={handleAnswer}
        />
      )}

      {evaluation && (
        <div className="flex justify-end">
          <button
            disabled={advancing}
            onClick={handleNext}
            className="inline-flex items-center gap-2 rounded-2xl border border-violet-300 bg-violet-200 px-7 py-3.5 text-base font-black text-slate-900 shadow-sm transition hover:bg-violet-300 disabled:opacity-50 dark:border-violet-500/40 dark:bg-violet-500/25 dark:text-violet-100 dark:hover:bg-violet-500/35"
          >
            {isLastQuestion ? 'Ver resumen final' : 'Siguiente pregunta'}
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
}
