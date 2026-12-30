'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Subject } from '@/lib/types';

interface SubjectFormState {
  code: string;
  name: string;
  semester: number;
  description: string;
}

const DEFAULT_FORM: SubjectFormState = {
  code: '',
  name: '',
  semester: 6,
  description: '',
};

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [form, setForm] = useState<SubjectFormState>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, 4000);
  }, []);

  const fetchSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<Subject[]>('/subjects');
      setSubjects(data);
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to load subjects.',
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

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
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  function openCreateModal() {
    setEditingSubject(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(subject: Subject) {
    setEditingSubject(subject);
    setForm({
      code: subject.code,
      name: subject.name,
      semester: subject.semester,
      description: subject.description ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setModalOpen(false);
    setEditingSubject(null);
    setFormError(null);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);

    if (!form.code.trim() || !form.name.trim()) {
      setFormError('Subject code and subject name are required.');
      return;
    }

    setSaving(true);
    const payload = {
      code: form.code.trim().toUpperCase(),
      name: form.name.trim(),
      semester: Number(form.semester),
      description: form.description.trim() || undefined,
    };

    try {
      if (editingSubject) {
        await api.patch<Subject>(`/subjects/${editingSubject.id}`, payload);
        showToast('success', `Updated subject ${payload.code}.`);
      } else {
        await api.post<Subject>('/subjects', payload);
        showToast('success', `Created subject ${payload.code}.`);
      }
      setModalOpen(false);
      setEditingSubject(null);
      await fetchSubjects();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save subject.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingSubject) return;
    setDeleting(true);
    try {
      await api.delete(`/subjects/${deletingSubject.id}`);
      showToast('success', `Deleted subject ${deletingSubject.code}.`);
      setDeletingSubject(null);
      await fetchSubjects();
    } catch (err) {
      showToast(
        'error',
        err instanceof Error ? err.message : 'Failed to delete subject.',
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-forest">
            Subjects
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage TU BCA courses that questions are linked to.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center rounded-lg bg-forest px-4 py-2.5 text-sm font-medium text-white transition hover:bg-forest-light"
        >
          + Add Subject
        </button>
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

      {/* Table Card */}
      <div className="overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-sm text-text-secondary">
            <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-border-subtle border-t-forest" />
            Loading subjects...
          </div>
        ) : subjects.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-base font-medium text-text-primary">
              No subjects yet
            </p>
            <p className="mt-1 text-sm text-text-secondary">
              Create your first BCA subject before adding MCQ questions.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex items-center rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light"
            >
              + Add Subject
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-subtle bg-background text-xs font-semibold uppercase tracking-wider text-text-secondary">
                  <th className="px-5 py-3.5">Code</th>
                  <th className="px-5 py-3.5">Subject Name</th>
                  <th className="px-5 py-3.5">Semester</th>
                  <th className="px-5 py-3.5">Active MCQs</th>
                  <th className="px-5 py-3.5">Description</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {subjects.map((subject) => (
                  <tr
                    key={subject.id}
                    className="transition hover:bg-background/70"
                  >
                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="inline-flex rounded-md bg-terracotta-soft px-2.5 py-1 font-mono text-xs font-semibold text-terracotta">
                        {subject.code}
                      </span>
                    </td>
                    <td className="px-5 py-4 font-medium text-text-primary">
                      {subject.name}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-text-secondary">
                      Semester {subject.semester}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <span className="inline-flex items-center rounded-full bg-forest/10 px-2.5 py-0.5 text-xs font-semibold text-forest">
                        {subject._count?.questions ?? 0}
                      </span>
                    </td>
                    <td className="max-w-xs truncate px-5 py-4 text-text-secondary">
                      {subject.description || '—'}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(subject)}
                          className="rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium text-text-primary transition hover:border-forest hover:text-forest"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSubject(subject)}
                          className="rounded-md border border-wrong/30 px-3 py-1.5 text-xs font-medium text-wrong transition hover:bg-wrong-soft"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Subject Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-modal-title"
            className="w-full max-w-lg rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl"
          >
            <div className="mb-5 flex items-start justify-between">
              <div>
                <h2
                  id="subject-modal-title"
                  className="text-lg font-semibold text-forest"
                >
                  {editingSubject ? 'Edit Subject' : 'Add Subject'}
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Every MCQ must be linked to a subject via its course record.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-md px-2 py-1 text-sm text-text-secondary hover:bg-background hover:text-text-primary"
              >
                Close
              </button>
            </div>

            {formError && (
              <div className="mb-4 rounded-lg border border-wrong/30 bg-wrong-soft px-3.5 py-2.5 text-sm text-wrong">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="subject-code"
                  className="mb-1 block text-sm font-medium text-text-primary"
                >
                  Subject Code <span className="text-wrong">*</span>
                </label>
                <input
                  id="subject-code"
                  type="text"
                  required
                  value={form.code}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      code: e.target.value.toUpperCase(),
                    }))
                  }
                  placeholder="CACS351"
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 font-mono text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
                <p className="mt-1 text-xs text-text-secondary">
                  Use the official TU BCA course code format (e.g., CACS351,
                  CACS352). Automatically trimmed and uppercased.
                </p>
              </div>

              <div>
                <label
                  htmlFor="subject-name"
                  className="mb-1 block text-sm font-medium text-text-primary"
                >
                  Subject Name <span className="text-wrong">*</span>
                </label>
                <input
                  id="subject-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Mobile Programming"
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </div>

              <div>
                <label
                  htmlFor="subject-semester"
                  className="mb-1 block text-sm font-medium text-text-primary"
                >
                  Semester
                </label>
                <select
                  id="subject-semester"
                  value={form.semester}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      semester: Number(e.target.value),
                    }))
                  }
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="subject-description"
                  className="mb-1 block text-sm font-medium text-text-primary"
                >
                  Description{' '}
                  <span className="font-normal text-text-secondary">
                    (optional)
                  </span>
                </label>
                <textarea
                  id="subject-description"
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  placeholder="Short overview of topics covered in this course..."
                  className="w-full rounded-lg border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/60 focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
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
                  disabled={saving}
                  className="rounded-lg bg-forest px-4 py-2 text-sm font-medium text-white transition hover:bg-forest-light disabled:opacity-60"
                >
                  {saving
                    ? 'Saving...'
                    : editingSubject
                      ? 'Save Changes'
                      : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl border border-border-subtle bg-surface p-6 shadow-xl"
          >
            <h2 className="text-lg font-semibold text-text-primary">
              Delete Subject?
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-text-primary">
                {deletingSubject.code} — {deletingSubject.name}
              </span>
              ? This will permanently remove the subject and its linked records.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeletingSubject(null)}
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
                {deleting ? 'Deleting...' : 'Delete Subject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
