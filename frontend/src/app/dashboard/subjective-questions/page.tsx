'use client';

import {
  ChangeEvent,
  DragEvent,
  FormEvent,
  useCallback,
  useEffect,
  useState,
} from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { PastPaper, Subject } from '@/lib/types';

type PaperType = 'practice' | 'exam';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface PaperFormState {
  subjectId: string;
  paperType: PaperType;
  examYear: string;
  title: string;
}

const DEFAULT_FORM: PaperFormState = {
  subjectId: '',
  paperType: 'exam',
  examYear: '',
  title: '',
};

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function SubjectiveQuestionsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [papers, setPapers] = useState<PastPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [pendingSubjectFilter, setPendingSubjectFilter] = useState('');
  const [appliedSubjectFilter, setAppliedSubjectFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<PastPaper | null>(null);
  const [form, setForm] = useState<PaperFormState>(DEFAULT_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingPaper, setDeletingPaper] = useState<PastPaper | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [lightboxPaper, setLightboxPaper] = useState<PastPaper | null>(null);
  const [zoomed, setZoomed] = useState(false);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4500);
  }, []);

  const fetchPapers = useCallback(
    async (subjectId: string) => {
      setLoading(true);
      try {
        const qs = subjectId
          ? `?subjectId=${encodeURIComponent(subjectId)}`
          : '';
        const data = await api.get<PastPaper[]>(`/past-papers${qs}`);
        setPapers(data);
      } catch (err) {
        showToast(
          'error',
          err instanceof Error
            ? err.message
            : 'Failed to load subjective question papers.',
        );
      } finally {
        setLoading(false);
      }
    },
    [showToast],
  );

  // Initial load: subjects and papers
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

    api
      .get<PastPaper[]>('/past-papers')
      .then((data) => {
        if (active) setPapers(data);
      })
      .catch((err) => {
        if (active) {
          showToast(
            'error',
            err instanceof Error
              ? err.message
              : 'Failed to load subjective question papers.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [showToast]);

  // Revoke object URLs created for local file previews
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  function handleApplyFilter() {
    setAppliedSubjectFilter(pendingSubjectFilter);
    void fetchPapers(pendingSubjectFilter);
  }

  function applySelectedFile(file: File | null) {
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      setFormError('Only JPG, PNG, or WEBP images are allowed.');
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setFormError('Image size must be 5 MB or less.');
      return;
    }

    setFormError(null);
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    applySelectedFile(file);
    e.target.value = '';
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0] ?? null;
    applySelectedFile(file);
  }

  function openCreateModal() {
    setEditingPaper(null);
    setForm({
      ...DEFAULT_FORM,
      subjectId:
        appliedSubjectFilter || (subjects[0] ? String(subjects[0].id) : ''),
    });
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(paper: PastPaper) {
    setEditingPaper(paper);
    setForm({
      subjectId: String(paper.subjectId),
      paperType: paper.examYear === null ? 'practice' : 'exam',
      examYear: paper.examYear ?? '',
      title: paper.title ?? '',
    });
    setSelectedFile(null);
    setPreviewUrl(paper.imageUrl);
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingPaper(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!form.subjectId) {
      setFormError('Please select a linked subject.');
      return;
    }

    if (form.paperType === 'exam' && !/^(19|20)\d{2}$/.test(form.examYear.trim())) {
      setFormError('Please enter a valid 4-digit exam year (e.g., 2081 or 2026).');
      return;
    }

    if (!editingPaper && !selectedFile) {
      setFormError('Please upload an image of the question paper.');
      return;
    }

    const formData = new FormData();
    formData.append('subjectId', form.subjectId);
    formData.append(
      'examYear',
      form.paperType === 'practice' ? '' : form.examYear.trim(),
    );
    if (form.title.trim() || editingPaper) {
      formData.append('title', form.title.trim());
    }
    if (selectedFile) {
      formData.append('image', selectedFile);
    }

    setSaving(true);
    try {
      if (editingPaper) {
        await api.patch<PastPaper>(`/past-papers/${editingPaper.id}`, formData);
        showToast('success', 'Question paper updated successfully.');
      } else {
        await api.post<PastPaper>('/past-papers', formData);
        showToast('success', 'Question paper uploaded successfully.');
      }
      setModalOpen(false);
      setEditingPaper(null);
      setSelectedFile(null);
      setPreviewUrl(null);
      await fetchPapers(appliedSubjectFilter);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save question paper.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingPaper) return;
    setDeleting(true);
    try {
      await api.delete(`/past-papers/${deletingPaper.id}`);
      showToast('success', 'Question paper deleted successfully.');
      setDeletingPaper(null);
      await fetchPapers(appliedSubjectFilter);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete question paper.',
      );
    } finally {
      setDeleting(false);
    }
  }

  const hasSubjects = subjects.length > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-forest">
            Subjective Questions
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Upload and manage past-year and practice question paper images.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-light"
        >
          + Add Question Paper
        </button>
      </div>

      {/* Top Filter Bar */}
      <div className="rounded-xl border border-border-subtle bg-surface p-4 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="w-full max-w-md">
            <label
              htmlFor="paper-filter-subject"
              className="mb-1 block text-xs font-medium text-text-secondary"
            >
              Subject
            </label>
            <select
              id="paper-filter-subject"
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
            onClick={handleApplyFilter}
            className="inline-flex h-[38px] items-center justify-center rounded-lg bg-forest px-5 text-sm font-medium text-white transition hover:bg-forest-light"
          >
            Filter
          </button>
        </div>
      </div>

      {/* Inline Toast */}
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

      {/* Card Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-sm"
            >
              <div className="aspect-[4/3] animate-pulse bg-border-subtle/50" />
              <div className="space-y-2.5 p-4">
                <div className="h-4 w-3/4 animate-pulse rounded bg-border-subtle/60" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-border-subtle/50" />
                <div className="flex gap-2 pt-2">
                  <div className="h-7 flex-1 animate-pulse rounded bg-border-subtle/50" />
                  <div className="h-7 flex-1 animate-pulse rounded bg-border-subtle/50" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : papers.length === 0 ? (
        <div className="rounded-xl border border-border-subtle bg-surface px-6 py-16 text-center shadow-sm">
          <p className="text-base font-medium text-text-primary">
            No question papers found
          </p>
          <p className="mt-1 text-sm text-text-secondary">
            {!hasSubjects
              ? 'Create a subject first, then upload subjective question papers linked to it.'
              : appliedSubjectFilter
                ? 'No papers uploaded for this subject yet. Click "+ Add Question Paper" to upload one.'
                : 'Upload your first past-year or practice question paper image.'}
          </p>
          {hasSubjects ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light"
            >
              + Add Question Paper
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {papers.map((paper) => (
            <article
              key={paper.id}
              className="flex flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-sm transition hover:border-forest/35 hover:shadow-md"
            >
              {/* Thumbnail */}
              <button
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setLightboxPaper(paper);
                }}
                aria-label={`Preview ${paper.title || paper.subject?.name || 'question paper'}`}
                className="group relative aspect-[4/3] w-full overflow-hidden border-b border-border-subtle bg-[#F9F9F6] text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={paper.imageUrl}
                  alt={paper.title || `${paper.subject?.code ?? 'Subject'} paper`}
                  className="h-full w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                />
                <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/60 px-2 py-1 text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
                  Preview
                </span>
              </button>

              {/* Footer */}
              <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {paper.subject && (
                      <span className="inline-flex rounded-md bg-terracotta-soft px-2 py-0.5 font-mono text-[11px] font-semibold text-terracotta">
                        {paper.subject.code} — {paper.subject.name}
                      </span>
                    )}
                    {paper.examYear ? (
                      <span className="inline-flex rounded-md bg-forest/10 px-2 py-0.5 text-[11px] font-semibold text-forest">
                        {paper.examYear}
                      </span>
                    ) : (
                      <span className="inline-flex rounded-md border border-border-subtle bg-background px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                        Practice
                      </span>
                    )}
                  </div>
                  {paper.title && (
                    <p className="line-clamp-1 text-sm font-medium text-text-primary">
                      {paper.title}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 border-t border-border-subtle pt-3">
                  <button
                    type="button"
                    onClick={() => openEditModal(paper)}
                    className="flex-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-xs font-medium text-text-primary transition hover:border-forest hover:text-forest"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingPaper(paper)}
                    className="flex-1 rounded-md border border-wrong/30 px-2.5 py-1.5 text-xs font-medium text-wrong transition hover:bg-wrong-soft"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Subjective Question Paper Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="paper-modal-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl bg-white shadow-xl"
          >
            {/* Fixed Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-[#E4E4DE] px-6 py-4">
              <div>
                <h2
                  id="paper-modal-title"
                  className="text-lg font-semibold text-forest"
                >
                  {editingPaper
                    ? 'Edit Question Paper'
                    : 'Add Subjective Question Paper'}
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Upload a JPG, PNG, or WEBP image (max 5 MB).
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
                    Every question paper must be linked to an existing subject.
                    Please create a subject first.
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

                  {/* Subject & Paper Type */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="paper-subject"
                        className="mb-1 block text-sm font-medium text-text-primary"
                      >
                        Linked Subject <span className="text-wrong">*</span>
                      </label>
                      <select
                        id="paper-subject"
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
                        Paper Type
                      </span>
                      <div className="grid grid-cols-2 rounded-lg border border-border-subtle bg-background p-1">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              paperType: 'practice',
                              examYear: '',
                            }))
                          }
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                            form.paperType === 'practice'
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
                              paperType: 'exam',
                            }))
                          }
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                            form.paperType === 'exam'
                              ? 'bg-forest text-white shadow-sm'
                              : 'text-text-secondary hover:text-text-primary'
                          }`}
                        >
                          Past-Year Exam
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Conditional Exam Year */}
                  {form.paperType === 'exam' && (
                    <div>
                      <label
                        htmlFor="paper-exam-year"
                        className="mb-1 block text-sm font-medium text-text-primary"
                      >
                        Exam Year <span className="text-wrong">*</span>
                      </label>
                      <input
                        id="paper-exam-year"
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
                        Only one active past-year paper is allowed per subject
                        per exam year.
                      </p>
                    </div>
                  )}

                  {/* Optional Title */}
                  <div>
                    <label
                      htmlFor="paper-title"
                      className="mb-1 block text-sm font-medium text-text-primary"
                    >
                      Title{' '}
                      <span className="font-normal text-text-secondary">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="paper-title"
                      type="text"
                      value={form.title}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder='e.g. "TU Board Exam" or "Model Set 1"'
                      className="w-full rounded-lg border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                    />
                  </div>

                  {/* Image Upload Dropzone */}
                  <div>
                    <span className="mb-1 block text-sm font-medium text-text-primary">
                      Question Paper Image{' '}
                      {!editingPaper && <span className="text-wrong">*</span>}
                    </span>
                    <label
                      htmlFor="paper-image-input"
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition ${
                        isDragging
                          ? 'border-forest bg-forest/5'
                          : 'border-border-subtle bg-[#F9F9F6] hover:border-forest/50'
                      }`}
                    >
                      <input
                        id="paper-image-input"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleFileInputChange}
                        className="sr-only"
                      />
                      {previewUrl ? (
                        <div className="w-full space-y-3">
                          <div className="mx-auto max-h-60 overflow-hidden rounded-lg border border-border-subtle bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={previewUrl}
                              alt="Question paper preview"
                              className="mx-auto max-h-60 w-auto object-contain"
                            />
                          </div>
                          <p className="text-xs font-medium text-forest">
                            {selectedFile
                              ? `${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB) — Click or drop to replace`
                              : 'Current image — Click or drop a new image to replace'}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1.5 py-4">
                          <p className="text-sm font-medium text-text-primary">
                            Click to browse or drag &amp; drop an image
                          </p>
                          <p className="text-xs text-text-secondary">
                            Supports JPG, PNG, or WEBP up to 5 MB
                          </p>
                        </div>
                      )}
                    </label>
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
                    className="inline-flex items-center gap-2 rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light disabled:opacity-60"
                  >
                    {saving && (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    )}
                    {saving
                      ? editingPaper
                        ? 'Saving...'
                        : 'Uploading...'
                      : editingPaper
                        ? 'Save Changes'
                        : 'Upload Paper'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Lightbox Image Preview Modal */}
      {lightboxPaper && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-black/85 p-4"
          onClick={() => setLightboxPaper(null)}
        >
          <div
            className="mx-auto mb-3 flex w-full max-w-6xl items-center justify-between gap-3 rounded-lg bg-forest/95 px-4 py-2.5 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {lightboxPaper.subject
                  ? `${lightboxPaper.subject.code} — ${lightboxPaper.subject.name}`
                  : 'Question Paper'}
                {lightboxPaper.examYear
                  ? ` (${lightboxPaper.examYear})`
                  : ' (Practice)'}
              </p>
              {lightboxPaper.title && (
                <p className="truncate text-xs text-white/75">
                  {lightboxPaper.title}
                </p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((prev) => !prev)}
                className="rounded-md border border-white/25 px-3 py-1.5 text-xs font-medium hover:bg-white/10"
              >
                {zoomed ? 'Fit Screen' : 'Zoom In'}
              </button>
              <button
                type="button"
                onClick={() => setLightboxPaper(null)}
                className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-forest hover:bg-white/90"
              >
                Close
              </button>
            </div>
          </div>

          <div
            className="mx-auto flex w-full max-w-6xl flex-1 items-center justify-center overflow-auto rounded-lg"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPaper.imageUrl}
              alt={lightboxPaper.title || 'Question paper preview'}
              onClick={() => setZoomed((prev) => !prev)}
              className={`cursor-zoom-in rounded-md bg-white transition ${
                zoomed
                  ? 'max-w-none cursor-zoom-out scale-100'
                  : 'max-h-[82vh] max-w-full object-contain'
              }`}
              style={zoomed ? { width: '150%' } : undefined}
            />
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingPaper && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold text-text-primary">
              Delete Question Paper?
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              Are you sure you want to delete this paper? It will be soft-deleted
              in the database for offline Android sync and its image will be
              removed from Cloudinary.
            </p>
            <div className="mt-3 rounded-lg border border-border-subtle bg-background px-3 py-2 text-sm font-medium text-text-primary">
              {deletingPaper.subject
                ? `${deletingPaper.subject.code} — `
                : ''}
              {deletingPaper.examYear
                ? `Exam ${deletingPaper.examYear}`
                : 'Practice Paper'}
              {deletingPaper.title ? ` (${deletingPaper.title})` : ''}
            </div>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingPaper(null)}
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
                {deleting ? 'Deleting...' : 'Delete Paper'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
