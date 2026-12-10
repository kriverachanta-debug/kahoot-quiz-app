import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckSquare,
  CircleDot,
  Globe,
  Link2,
  ListOrdered,
  Lock,
  Play,
  Plus,
  Save,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { ImageUploadField } from '../components/ImageUploadField';
import { QuizImportExport } from '../components/QuizImportExport';
import { convertQuizToFlashcards } from '../lib/api';
import {
  EditableOption,
  EditableQuestion,
  QuestionOrder,
  QuestionType,
  QuizDetail,
  QuizVisibility,
} from '../types';

function createEmptyQuestion(type: QuestionType = 'SINGLE_CHOICE'): EditableQuestion {
  if (type === 'MATCHING') {
    return {
      type,
      prompt: '',
      imageUrl: null,
      timeLimitSec: 25,
      basePoints: 1000,
      options: [
        { text: '', isCorrect: true, matchPairText: '' },
        { text: '', isCorrect: true, matchPairText: '' },
      ],
    };
  }

  return {
    type,
    prompt: '',
    imageUrl: null,
    timeLimitSec: 20,
    basePoints: 1000,
    options: [
      { text: '', isCorrect: true, matchPairText: '' },
      { text: '', isCorrect: false, matchPairText: '' },
    ],
  };
}

export function QuizEditorPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<QuizVisibility>('PUBLIC');
  const [questionOrder, setQuestionOrder] = useState<QuestionOrder>('SEQUENTIAL');
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('');
  const [questions, setQuestions] = useState<EditableQuestion[]>([createEmptyQuestion()]);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [importError, setImportError] = useState('');
  const [openConvert, setOpenConvert] = useState(false);
  const [converting, setConverting] = useState(false);
  const [convertTitle, setConvertTitle] = useState('');
  const [convertVisibility, setConvertVisibility] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiFetch<{ quiz: QuizDetail }>(`/api/quizzes/${id}`)
      .then((res) => {
        const q = res.quiz;
        setTitle(q.title);
        setDescription(q.description);
        setVisibility(q.visibility);
        setQuestionOrder(q.questionOrder);
        setCoverImageUrl(q.coverImageUrl ?? null);
        setTagsInput((q.tags ?? []).join(', '));
        if (q.questions?.length) {
          setQuestions(
            q.questions.map((item) => ({
              type: item.type,
              prompt: item.prompt,
              imageUrl: item.imageUrl ?? null,
              timeLimitSec: item.timeLimitSec,
              basePoints: item.basePoints,
              options: item.options.map((o) => ({
                text: o.text,
                isCorrect: o.isCorrect,
                matchPairText: o.matchPairText ?? '',
              })),
            }))
          );
        }
      })
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [id]);

  const updateQuestion = (qIdx: number, patch: Partial<EditableQuestion>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qIdx ? { ...q, ...patch } : q))
    );
  };

  const changeQuestionType = (qIdx: number, newType: QuestionType) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        let nextOptions: EditableOption[] = q.options.map((o) => ({ ...o }));
        if (newType === 'SINGLE_CHOICE') {
          const firstCorrect = nextOptions.findIndex((o) => o.isCorrect);
          const targetIdx = firstCorrect >= 0 ? firstCorrect : 0;
          nextOptions = nextOptions.map((o, oIdx) => ({
            ...o,
            isCorrect: oIdx === targetIdx,
          }));
        } else if (newType === 'MULTIPLE_CHOICE') {
          if (!nextOptions.some((o) => o.isCorrect) && nextOptions.length > 0) {
            nextOptions[0].isCorrect = true;
          }
        } else if (newType === 'MATCHING') {
          nextOptions = nextOptions.map((o) => ({ ...o, isCorrect: true }));
        }
        return { ...q, type: newType, options: nextOptions };
      })
    );
  };

  const addOption = (qIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx || q.options.length >= 6) return q;
        return {
          ...q,
          options: [
            ...q.options,
            { text: '', isCorrect: q.type === 'MATCHING', matchPairText: '' },
          ],
        };
      })
    );
  };

  const removeOption = (qIdx: number, oIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx || q.options.length <= 2) return q;
        const next = q.options.filter((_, i) => i !== oIdx);
        if (q.type === 'SINGLE_CHOICE' && !next.some((o) => o.isCorrect)) {
          next[0].isCorrect = true;
        }
        return { ...q, options: next };
      })
    );
  };

  const updateOption = (qIdx: number, oIdx: number, patch: Partial<EditableOption>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIdx) return q;
        const nextOptions = q.options.map((opt, i) => {
          if (q.type === 'SINGLE_CHOICE' && patch.isCorrect === true) {
            return { ...opt, ...(i === oIdx ? patch : { isCorrect: false }) };
          }
          return i === oIdx ? { ...opt, ...patch } : opt;
        });
        return { ...q, options: nextOptions };
      })
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        title,
        description,
        visibility,
        questionOrder,
        coverImageUrl,
        tags: tagsInput
          .split(',')
          .map((tag) => tag.trim())
          .filter(Boolean)
          .slice(0, 8),
        questions: questions.map((q) => ({
          type: q.type,
          prompt: q.prompt,
          imageUrl: q.imageUrl,
          timeLimitSec: Number(q.timeLimitSec),
          basePoints: Number(q.basePoints),
          options: q.options.map((o) => ({
            text: o.text,
            isCorrect: q.type === 'MATCHING' ? true : o.isCorrect,
            matchPairText: q.type === 'MATCHING' ? o.matchPairText : null,
          })),
        })),
      };

      if (isEditing && id) {
        await apiFetch(`/api/quizzes/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/quizzes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      navigate('/my-quizzes');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToFlashcards = async () => {
    if (!id) return;
    setConverting(true);
    setError('');
    try {
      const res = await convertQuizToFlashcards(id, {
        title: convertTitle,
        description: '',
        visibility: convertVisibility,
      });
      setOpenConvert(false);
      navigate(`/flashcards/${res.set.id}/practice`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setConverting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center font-medium text-slate-600 dark:text-slate-400">
        Cargando cuestionario...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <form onSubmit={handleSave} className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">
            {isEditing ? 'Editar cuestionario' : 'Crear nuevo cuestionario'}
          </h1>
          <div className="flex flex-wrap gap-2">
            {isEditing && (
              <button
                type="button"
                onClick={() => {
                  setConvertTitle(title);
                  setConvertVisibility(visibility);
                  setOpenConvert(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-300 bg-violet-50 px-4 py-3 text-sm font-bold text-slate-900 shadow-sm transition hover:bg-violet-100 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
              >
                <Play className="h-4 w-4 text-violet-700 dark:text-violet-400" />
                Convertir a flashcards
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400 bg-emerald-200 px-6 py-3 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
            >
              <Save className="h-4 w-4 text-emerald-900 dark:text-emerald-300" />
              {saving ? 'Guardando...' : 'Guardar cuestionario'}
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-300 bg-rose-100 p-4 text-sm font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            {error}
          </div>
        )}

        {/* Quiz Metadata */}
        <section className="space-y-4 rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/90">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              Título del cuestionario
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Cultura General y Ciencia"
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
              placeholder="Describe brevemente de qué trata tu cuestionario..."
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUploadField
              label="Portada del cuestionario"
              value={coverImageUrl}
              onChange={setCoverImageUrl}
              hint="Opcional. Se mostrará en la card del cuestionario."
              previewClassName="h-32"
            />

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Etiquetas
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Ej. ciencia, historia, cultura"
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
              />
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Separa las etiquetas con comas (máximo 8).
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                Orden de preguntas al jugar
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuestionOrder('SEQUENTIAL')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                    questionOrder === 'SEQUENTIAL'
                      ? 'border-violet-400 bg-violet-100 text-slate-900 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <ListOrdered className="h-4 w-4" /> Por creación
                </button>
                <button
                  type="button"
                  onClick={() => setQuestionOrder('RANDOM')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                    questionOrder === 'RANDOM'
                      ? 'border-violet-400 bg-violet-100 text-slate-900 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Shuffle className="h-4 w-4" /> Aleatorio
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Questions Builder */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
              Preguntas ({questions.length})
            </h2>
            <div className="flex items-center gap-2">
              <QuizImportExport
                questions={questions}
                onImport={(nextQuestions) => {
                  setQuestions(nextQuestions);
                  setImportError('');
                }}
                onError={setImportError}
              />
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, createEmptyQuestion()])}
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-300 bg-violet-100 px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-violet-200 dark:border-violet-500/40 dark:bg-violet-500/20 dark:text-violet-100 dark:hover:bg-violet-500/30"
              >
                <Plus className="h-4 w-4" /> Añadir pregunta
              </button>
            </div>
          </div>

          {importError && (
            <div className="rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-semibold text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 mb-4">
              {importError}
            </div>
          )}

          {questions.map((q, qIdx) => (
            <div
              key={qIdx}
              className="space-y-4 rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900/90"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="rounded-lg bg-sky-100 px-3 py-1 text-xs font-black text-sky-950 dark:bg-sky-500/20 dark:text-sky-100">
                  Pregunta #{qIdx + 1}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={q.timeLimitSec}
                    onChange={(e) =>
                      updateQuestion(qIdx, { timeLimitSec: Number(e.target.value) })
                    }
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {[10, 15, 20, 30, 45, 60, 90].map((sec) => (
                      <option key={sec} value={sec}>
                        Timer: {sec}s
                      </option>
                    ))}
                  </select>

                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-900 hover:bg-rose-200 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Quitar
                    </button>
                  )}
                </div>
              </div>

              {/* Question Type Selector */}
              <div className="grid gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => changeQuestionType(qIdx, 'SINGLE_CHOICE')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    q.type === 'SINGLE_CHOICE'
                      ? 'border-violet-400 bg-violet-100 text-slate-900 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <CircleDot className="h-4 w-4" /> Marca opción correcta
                </button>
                <button
                  type="button"
                  onClick={() => changeQuestionType(qIdx, 'MULTIPLE_CHOICE')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    q.type === 'MULTIPLE_CHOICE'
                      ? 'border-violet-400 bg-violet-100 text-slate-900 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <CheckSquare className="h-4 w-4" /> Opción múltiple
                </button>
                <button
                  type="button"
                  onClick={() => changeQuestionType(qIdx, 'MATCHING')}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                    q.type === 'MATCHING'
                      ? 'border-violet-400 bg-violet-100 text-slate-900 dark:border-violet-500/60 dark:bg-violet-500/25 dark:text-violet-100'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  <Link2 className="h-4 w-4" /> Enlazar respuestas
                </button>
              </div>

              <input
                type="text"
                required
                value={q.prompt}
                onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                placeholder="Escribe el enunciado de la pregunta..."
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
              />

              <ImageUploadField
                label="Imagen de la pregunta (opcional)"
                value={q.imageUrl}
                onChange={(url) => updateQuestion(qIdx, { imageUrl: url })}
                hint="Se mostrará junto al enunciado en solitario y en la partida en vivo."
                previewClassName="h-36"
              />

              {/* Options or Matching Pairs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    {q.type === 'MATCHING'
                      ? 'Pares a enlazar (Izquierda ↔ Derecha)'
                      : q.type === 'SINGLE_CHOICE'
                        ? 'Opciones (marca exactamente 1 correcta)'
                        : 'Opciones (marca 1 o más correctas)'}
                  </span>
                  {q.options.length < 6 && (
                    <button
                      type="button"
                      onClick={() => addOption(qIdx)}
                      className="text-xs font-bold text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      + Añadir opción
                    </button>
                  )}
                </div>

                {q.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex flex-wrap items-center gap-2.5">
                    {q.type !== 'MATCHING' ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            updateOption(qIdx, oIdx, {
                              isCorrect: q.type === 'SINGLE_CHOICE' ? true : !opt.isCorrect,
                            })
                          }
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-bold transition ${
                            opt.isCorrect
                              ? 'border-emerald-400 bg-emerald-200 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-500/25 dark:text-emerald-100'
                              : 'border-slate-300 bg-slate-50 text-slate-500 hover:text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                          }`}
                          title={opt.isCorrect ? 'Respuesta correcta' : 'Marcar como correcta'}
                        >
                          {opt.isCorrect ? '✓' : oIdx + 1}
                        </button>
                        <input
                          type="text"
                          required
                          value={opt.text}
                          onChange={(e) => updateOption(qIdx, oIdx, { text: e.target.value })}
                          placeholder={`Opción ${oIdx + 1}`}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
                        />
                      </>
                    ) : (
                      <>
                        <input
                          type="text"
                          required
                          value={opt.text}
                          onChange={(e) => updateOption(qIdx, oIdx, { text: e.target.value })}
                          placeholder={`Elemento A${oIdx + 1}`}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
                        />
                        <span className="font-bold text-slate-500 dark:text-slate-400">↔</span>
                        <input
                          type="text"
                          required
                          value={opt.matchPairText}
                          onChange={(e) =>
                            updateOption(qIdx, oIdx, { matchPairText: e.target.value })
                          }
                          placeholder={`Pareja B${oIdx + 1}`}
                          className="flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-400 focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-violet-500"
                        />
                      </>
                    )}

                    {q.options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(qIdx, oIdx)}
                        className="rounded-xl p-2 text-slate-500 hover:bg-rose-100 hover:text-rose-800 dark:text-slate-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400 bg-emerald-200 px-8 py-3.5 text-base font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
          >
            <Save className="h-5 w-5 text-emerald-900 dark:text-emerald-300" />
            {saving ? 'Guardando...' : 'Guardar cuestionario'}
          </button>
        </div>
      </form>

      {openConvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-md">
            <div className="rounded-3xl border border-violet-200 bg-white/90 p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900/90">
              <div className="mb-4 flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-400">
                  <Play className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
                  Convertir a flashcards
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setOpenConvert(false)}
                className="absolute right-3 top-3 rounded-xl p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                aria-label="Cerrar"
              >
                ✕
              </button>

              <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
                Se extraerán las preguntas y sus respuestas correctas de este cuestionario para crear un set de flashcards.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Título del set
                  </label>
                  <input
                    type="text"
                    required
                    minLength={1}
                    maxLength={200}
                    value={convertTitle}
                    onChange={(e) => setConvertTitle(e.target.value)}
                    placeholder="Ej. Capitales del mundo - Flashcards"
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
                      onClick={() => setConvertVisibility('PUBLIC')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                        convertVisibility === 'PUBLIC'
                          ? 'border-emerald-400 bg-emerald-100 text-emerald-950 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Público
                    </button>
                    <button
                      type="button"
                      onClick={() => setConvertVisibility('PRIVATE')}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-bold transition ${
                        convertVisibility === 'PRIVATE'
                          ? 'border-amber-400 bg-amber-100 text-amber-950 dark:border-amber-500/50 dark:bg-amber-500/20 dark:text-amber-100'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      Privado
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setOpenConvert(false)}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleConvertToFlashcards}
                  disabled={converting}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400 bg-emerald-200 px-6 py-2.5 text-sm font-black text-slate-900 shadow-sm transition hover:bg-emerald-300 disabled:opacity-50 dark:border-emerald-500/50 dark:bg-emerald-500/20 dark:text-emerald-100 dark:hover:bg-emerald-500/30"
                >
                  {converting ? 'Convirtiendo...' : 'Convertir a flashcards'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
