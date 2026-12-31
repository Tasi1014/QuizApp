'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type {
  CorrectOption,
  Question,
  QuestionFiltersResponse,
  Subject,
} from '@/lib/types';

const OPTIONS: {
  key: CorrectOption;
  field: 'optionA' | 'optionB' | 'optionC' | 'optionD';
  label: string;
}[] = [
  { key: 'A', field: 'optionA', label: 'Option A' },
  { key: 'B', field: 'optionB', label: 'Option B' },
  { key: 'C', field: 'optionC', label: 'Option C' },
  { key: 'D', field: 'optionD', label: 'Option D' },
];

type QuestionType = 'practice' | 'exam';

interface QuestionFormState {
  subjectId: string;
  questionType: QuestionType;
  examYear: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: CorrectOption;
  explanation: string;
}

const DEFAULT_FORM: QuestionFormState = {
  subjectId: '',
  questionType: 'practice',
  examYear: '',
  questionText: '',
  optionA: '',
  optionB: '',
  optionC: '',
  optionD: '',
  correctOption: 'A',
  explanation: '',
};

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function QuestionsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [filtersData, setFiltersData] =
    useState<QuestionFiltersResponse | null>(null);
  const [filtersLoading, setFiltersLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [pendingSubjectFilter, setPendingSubjectFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  // 'all' | 'practice' | '<year>'
  const [activeTypeFilter, setActiveTypeFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [form, setForm] = useState<QuestionFormState>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingQuestion, setDeletingQuestion] = useState<Question | null>(
    null,
  );
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4000);
  }, []);

  const refreshFilters = useCallback(
    async (subjectId: string) => {
      if (!subjectId) {
        setFiltersData(null);
        return;
      }
      setFiltersLoading(true);
      try {
        const data = await api.get<QuestionFiltersResponse>(
          `/questions/filters?subjectId=${encodeURIComponent(subjectId)}`,
        );
        setFiltersData(data);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Failed to load question filters.',
        );
      } finally {
        setFiltersLoading(false);
      }
    },
    [showToast],
  );

  const refreshQuestions = useCallback(
    async (subjectId: string, typeFilter: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (subjectId) params.set('subjectId', subjectId);
        if (subjectId && typeFilter !== 'all') {
          params.set('examYear', typeFilter);
        }
        const qs = params.toString();
        const data = await api.get<Question[]>(
          `/questions${qs ? `?${qs}` : ''}`,
        );
        setQuestions(data);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error ? err.message : 'Failed to load questions.',
        );
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  // Initial load: subjects
  useEffect(() => {
    let active = true;
    api
      .get<Subject[]>('/subjects')
      .then((data) => {
        if (active) setSubjects(data);
      })
      .catch((err) => {
        if (active) {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to load subjects.',
          );
        }
      })
      .finally(() => {
        if (active) setSubjectsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  // Load questions whenever subjectFilter or activeTypeFilter changes
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (subjectFilter) params.set('subjectId', subjectFilter);
    if (subjectFilter && activeTypeFilter !== 'all') {
      params.set('examYear', activeTypeFilter);
    }
    const qs = params.toString();

    api
      .get<Question[]>(`/questions${qs ? `?${qs}` : ''}`)
      .then((data) => {
        if (active) setQuestions(data);
      })
      .catch((err) => {
        if (active) {
          showToast(
            'error',
            err instanceof Error ? err.message : 'Failed to load questions.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subjectFilter, activeTypeFilter, showToast]);

  // Load dynamic filter counts whenever subjectFilter changes
  useEffect(() => {
    if (!subjectFilter) return;
    let active = true;
    api
      .get<QuestionFiltersResponse>(
        `/questions/filters?subjectId=${encodeURIComponent(subjectFilter)}`,
      )
      .then((data) => {
        if (active) setFiltersData(data);
      })
      .catch((err) => {
        if (active) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'Failed to load question filters.',
          );
        }
      })
      .finally(() => {
        if (active) setFiltersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [subjectFilter, showToast]);

  function handleApplySubjectFilter() {
    const nextSubjectId = pendingSubjectFilter;
    setSubjectFilter(nextSubjectId);
    setActiveTypeFilter('all');
    setLoading(true);
    if (nextSubjectId) {
      setFiltersLoading(true);
      void Promise.all([
        refreshQuestions(nextSubjectId, 'all'),
        refreshFilters(nextSubjectId),
      ]);
    } else {
      setFiltersData(null);
      setFiltersLoading(false);
      void refreshQuestions('', 'all');
    }
  }

  function handleTypeFilterClick(nextFilter: string) {
    if (nextFilter === activeTypeFilter) return;
    setLoading(true);
    setActiveTypeFilter(nextFilter);
  }

  function openCreateModal() {
    setEditingQuestion(null);
    const defaultType: QuestionType =
      subjectFilter &&
      activeTypeFilter !== 'all' &&
      activeTypeFilter !== 'practice'
        ? 'exam'
        : 'practice';
    setForm({
      ...DEFAULT_FORM,
      subjectId: subjectFilter || (subjects[0] ? String(subjects[0].id) : ''),
      questionType: defaultType,
      examYear: defaultType === 'exam' ? activeTypeFilter : '',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(question: Question) {
    setEditingQuestion(question);
    setForm({
      subjectId: String(question.subjectId),
      questionType: question.examYear === null ? 'practice' : 'exam',
      examYear: question.examYear ?? '',
      questionText: question.questionText,
      optionA: question.optionA,
      optionB: question.optionB,
      optionC: question.optionC,
      optionD: question.optionD,
      correctOption: question.correctOption,
      explanation: question.explanation ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingQuestion(null);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!form.subjectId) {
      setFormError('Please select a linked subject.');
      return;
    }

    if (form.questionType === 'exam' && !form.examYear.trim()) {
      setFormError('Please enter a valid 4-digit exam year (e.g., 2081 or 2026).');
      return;
    }

    if (
      !form.questionText.trim() ||
      !form.optionA.trim() ||
      !form.optionB.trim() ||
      !form.optionC.trim() ||
      !form.optionD.trim()
    ) {
      setFormError('Question text and all four options are required.');
      return;
    }

    setSaving(true);
    const payload = {
      subjectId: Number(form.subjectId),
      questionText: form.questionText.trim(),
      optionA: form.optionA.trim(),
      optionB: form.optionB.trim(),
      optionC: form.optionC.trim(),
      optionD: form.optionD.trim(),
      correctOption: form.correctOption,
      explanation: form.explanation.trim() || undefined,
      examYear: form.questionType === 'practice' ? null : form.examYear.trim(),
    };

    try {
      if (editingQuestion) {
        await api.patch<Question>(`/questions/${editingQuestion.id}`, payload);
        showToast('success', 'Question updated successfully.');
      } else {
        await api.post<Question>('/questions', payload);
        showToast('success', 'Question added successfully.');
      }
      setModalOpen(false);
      setEditingQuestion(null);
      await Promise.all([
        refreshQuestions(subjectFilter, activeTypeFilter),
        refreshFilters(subjectFilter),
      ]);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save question.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingQuestion) return;
    setDeleting(true);
    try {
      await api.delete(`/questions/${deletingQuestion.id}`);
      showToast('success', 'Question soft-deleted successfully.');
      setDeletingQuestion(null);
      await Promise.all([
        refreshQuestions(subjectFilter, activeTypeFilter),
        refreshFilters(subjectFilter),
      ]);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete question.',
      );
    } finally {
      setDeleting(false);
    }
  }

  const hasSubjects = subjects.length > 0;
  const currentFilters =
    subjectFilter &&
    filtersData &&
    String(filtersData.subjectId) === subjectFilter
      ? filtersData
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-forest">
            Questions
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage practice and past-year exam MCQs synced to the Android app.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-light"
        >
          + Add Question
        </button>
      </div>

      {/* Subject Dropdown & Dynamic Year / Practice Filter Bar */}
      <div className="space-y-4 rounded-xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full max-w-md">
            <label
              htmlFor="filter-subject"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Subject
            </label>
            <select
              id="filter-subject"
              value={pendingSubjectFilter}
              onChange={(e) => setPendingSubjectFilter(e.target.value)}
              className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            >
              <option value="">All subjects</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.code} — {subject.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleApplySubjectFilter}
            className="inline-flex h-[38px] items-center justify-center rounded-lg bg-forest px-5 text-sm font-medium text-white transition hover:bg-forest-light"
          >
            Filter
          </button>
        </div>

        {subjectFilter && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
            {filtersLoading ? (
              <span className="text-xs text-text-secondary">
                Loading year & practice filters...
              </span>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleTypeFilterClick('all')}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    activeTypeFilter === 'all'
                      ? 'border-forest bg-forest text-white'
                      : 'border-border-subtle bg-white text-text-primary hover:border-forest/40'
                  }`}
                >
                  All
                </button>

                {currentFilters?.years.map((item) => (
                  <button
                    key={item.year}
                    type="button"
                    onClick={() => handleTypeFilterClick(item.year)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      activeTypeFilter === item.year
                        ? 'border-forest bg-forest text-white'
                        : 'border-border-subtle bg-white text-text-primary hover:border-forest/40'
                    }`}
                  >
                    {item.year} ({item.count}/10)
                  </button>
                ))}

                {currentFilters && currentFilters.practiceCount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleTypeFilterClick('practice')}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      activeTypeFilter === 'practice'
                        ? 'border-forest bg-forest text-white'
                        : 'border-border-subtle bg-white text-text-primary hover:border-forest/40'
                    }`}
                  >
                    Practice Questions ({currentFilters.practiceCount})
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {/* Inline Toast / Banner */}
      {toast && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm font-medium ${
            toast.type === 'success'
              ? 'border-correct/30 bg-correct-soft text-correct'
              : 'border-wrong/30 bg-wrong-soft text-wrong'
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-4 text-xs underline opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Question list */}
      {loading ? (
        <div className="flex items-center justify-center rounded-xl border border-border-subtle bg-surface py-16 text-sm text-text-secondary">
          <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-border-subtle border-t-forest" />
          Loading questions...
        </div>
      ) : questions.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-surface px-6 py-16 text-center shadow-sm">
          <p className="text-base font-medium text-text-primary">
            No questions found
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {subjectFilter
              ? 'This selection has no MCQs yet. Click "+ Add Question" to create one.'
              : hasSubjects
                ? 'Start building your question bank by adding your first MCQ.'
                : 'Create a subject first, then add MCQ questions linked to it.'}
          </p>
          {hasSubjects ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light"
            >
              + Add Question
            </button>
          ) : (
            <Link
              href="/dashboard/subjects"
              className="mt-4 inline-flex items-center rounded-lg bg-terracotta px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              Go to Subjects
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((q) => (
            <article
              key={q.id}
              className="rounded-xl border border-border-subtle bg-surface p-5 shadow-sm transition hover:border-forest/30"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {q.subject && (
                    <span className="inline-flex rounded-md bg-terracotta-soft px-2.5 py-1 font-mono text-xs font-semibold text-terracotta">
                      {q.subject.code}
                    </span>
                  )}
                  {q.examYear ? (
                    <span className="inline-flex rounded-md bg-forest/10 px-2.5 py-1 text-xs font-medium text-forest">
                      {q.examYear}
                    </span>
                  ) : (
                    <span className="inline-flex rounded-md border border-border-subtle bg-background px-2.5 py-1 text-xs font-medium text-text-secondary">
                      Practice
                    </span>
                  )}
                  {q.subject && (
                    <span className="text-xs text-text-secondary">
                      {q.subject.name}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(q)}
                    className="rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium text-text-primary transition hover:border-forest hover:text-forest"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingQuestion(q)}
                    className="rounded-md border border-wrong/30 px-3 py-1.5 text-xs font-medium text-wrong transition hover:bg-wrong-soft"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <h2 className="mt-3 text-base font-medium leading-relaxed text-text-primary">
                {q.questionText}
              </h2>

              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {OPTIONS.map((opt) => {
                  const isCorrect = q.correctOption === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm ${
                        isCorrect
                          ? 'border-correct bg-correct-soft font-medium text-correct'
                          : 'border-border-subtle bg-background text-text-primary'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          isCorrect
                            ? 'bg-correct text-white'
                            : 'bg-border-subtle/70 text-text-secondary'
                        }`}
                      >
                        {opt.key}
                      </span>
                      <span className="flex-1">{q[opt.field]}</span>
                      {isCorrect && (
                        <span className="shrink-0 text-xs font-semibold">
                          Correct
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div className="mt-4 rounded-lg border border-border-subtle bg-background px-4 py-3 text-sm text-text-secondary">
                  <span className="font-semibold text-forest">
                    Explanation:{' '}
                  </span>
                  {q.explanation}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Question Modal (fixed header + scrollable body + fixed footer) */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="question-modal-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#E4E4DE] px-6 py-4">
              <div>
                <h2
                  id="question-modal-title"
                  className="text-lg font-semibold text-forest"
                >
                  {editingQuestion ? 'Edit Question' : 'Add Question'}
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Select the radio button beside the right answer.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-md text-text-secondary transition hover:bg-background hover:text-text-primary"
              >
                <span className="text-lg leading-none">&times;</span>
              </button>
            </div>

            {!subjectsLoading && !hasSubjects ? (
              <div className="flex-1 overflow-y-auto px-6 py-8">
                <div className="rounded-xl border border-terracotta/30 bg-terracotta-soft p-5 text-center">
                  <p className="text-sm font-semibold text-text-primary">
                    No subjects available yet
                  </p>
                  <p className="mt-1 text-sm text-text-secondary">
                    Every MCQ must be linked to an existing subject. Please
                    create a subject first before adding questions.
                  </p>
                  <Link
                    href="/dashboard/subjects"
                    className="mt-4 inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light"
                  >
                    Go to Subjects
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="flex min-h-0 flex-1 flex-col"
              >
                {/* Scrollable Body */}
                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
                  {formError && (
                    <div
                      role="alert"
                      className="rounded-lg border border-wrong/30 bg-wrong-soft px-3.5 py-2.5 text-sm font-medium text-wrong"
                    >
                      {formError}
                    </div>
                  )}

                  {/* Subject & Question Type */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="q-subject"
                        className="mb-1 block text-sm font-medium text-text-primary"
                      >
                        Linked Subject <span className="text-wrong">*</span>
                      </label>
                      <select
                        id="q-subject"
                        required
                        value={form.subjectId}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            subjectId: e.target.value,
                          }))
                        }
                        className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                      >
                        <option value="" disabled>
                          Select a subject
                        </option>
                        {subjects.map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.code} — {subject.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <span className="mb-1 block text-sm font-medium text-text-primary">
                        Question Type
                      </span>
                      <div className="grid grid-cols-2 rounded-lg border border-border-subtle bg-background p-1">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              questionType: 'practice',
                              examYear: '',
                            }))
                          }
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                            form.questionType === 'practice'
                              ? 'bg-forest text-white shadow-sm'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          Practice Question
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              questionType: 'exam',
                            }))
                          }
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                            form.questionType === 'exam'
                              ? 'bg-forest text-white shadow-sm'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          Past-Year Exam
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Conditional Exam Year input */}
                  {form.questionType === 'exam' && (
                    <div>
                      <label
                        htmlFor="q-exam-year"
                        className="mb-1 block text-sm font-medium text-text-primary"
                      >
                        Exam Year <span className="text-wrong">*</span>
                      </label>
                      <input
                        id="q-exam-year"
                        type="text"
                        required
                        value={form.examYear}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            examYear: e.target.value,
                          }))
                        }
                        placeholder="e.g. 2081 or 2026"
                        className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                      />
                      <p className="mt-1 text-xs text-text-secondary">
                        Maximum 10 active MCQs allowed per subject per exam
                        year.
                      </p>
                    </div>
                  )}

                  {/* Question Text */}
                  <div>
                    <label
                      htmlFor="q-text"
                      className="mb-1 block text-sm font-medium text-text-primary"
                    >
                      Question Text <span className="text-wrong">*</span>
                    </label>
                    <textarea
                      id="q-text"
                      rows={2}
                      required
                      value={form.questionText}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          questionText: e.target.value,
                        }))
                      }
                      placeholder="Write the multiple-choice question here..."
                      className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                    />
                  </div>

                  {/* Options */}
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-text-primary">
                      Answer Options <span className="text-wrong">*</span>
                    </p>
                    {OPTIONS.map((opt) => {
                      const isCorrect = form.correctOption === opt.key;
                      return (
                        <div
                          key={opt.key}
                          className={`flex items-center gap-3 rounded-lg border p-2 transition ${
                            isCorrect
                              ? 'border-correct bg-correct-soft'
                              : 'border-border-subtle bg-background'
                          }`}
                        >
                          <label className="flex cursor-pointer items-center gap-2 pl-1">
                            <input
                              type="radio"
                              name="correctOption"
                              checked={isCorrect}
                              onChange={() =>
                                setForm((prev) => ({
                                  ...prev,
                                  correctOption: opt.key,
                                }))
                              }
                              aria-label={`Mark ${opt.label} as correct`}
                              className="h-4 w-4 accent-[#1E8E5A]"
                            />
                            <span
                              className={`text-xs font-semibold ${
                                isCorrect
                                  ? 'text-correct'
                                  : 'text-text-secondary'
                              }`}
                            >
                              {opt.key}
                            </span>
                          </label>
                          <input
                            type="text"
                            required
                            value={form[opt.field]}
                            onChange={(e) =>
                              setForm((prev) => ({
                                ...prev,
                                [opt.field]: e.target.value,
                              }))
                            }
                            placeholder={`Enter ${opt.label}`}
                            className="flex-1 rounded-md border border-border-subtle bg-surface px-3 py-1.5 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                          />
                          {isCorrect && (
                            <span className="hidden pr-1 text-xs font-semibold text-correct sm:inline">
                              Correct
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Explanation */}
                  <div>
                    <label
                      htmlFor="q-explanation"
                      className="mb-1 block text-sm font-medium text-text-primary"
                    >
                      Explanation{' '}
                      <span className="font-normal text-text-secondary">
                        (optional)
                      </span>
                    </label>
                    <textarea
                      id="q-explanation"
                      rows={2}
                      value={form.explanation}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          explanation: e.target.value,
                        }))
                      }
                      placeholder="Briefly explain why this answer is correct..."
                      className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                    />
                  </div>
                </div>

                {/* Fixed Footer */}
                <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[#E4E4DE] bg-white px-6 py-4">
                  <button
                    type="button"
                    onClick={closeModal}
                    disabled={saving}
                    className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary transition hover:bg-background disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || !hasSubjects}
                    className="rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light disabled:opacity-60"
                  >
                    {saving ? 'Saving...' : 'Save Question'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Soft-delete Confirmation Modal */}
      {deletingQuestion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold text-text-primary">
              Delete Question?
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              This question will be soft-deleted so the Android app can detect
              and remove it during offline SQLite sync.
            </p>
            <p className="mt-3 line-clamp-2 rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm font-medium text-text-primary">
              {deletingQuestion.questionText}
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingQuestion(null)}
                disabled={deleting}
                className="rounded-lg border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary transition hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-lg bg-wrong px-4 py-2 text-sm font-medium text-white transition hover:bg-wrong/90 disabled:opacity-60"
              >
                {deleting ? 'Deleting...' : 'Delete Question'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
