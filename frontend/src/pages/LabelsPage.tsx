import { useCallback, useContext, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  Pencil,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Input } from '../components/common/Input';
import { Modal } from '../components/common/Modal';
import { Header } from '../components/layout/Header';
import { TasksContext } from '../context/contexts';
import { extractApiErrorMessage } from '../services/apiClient';
import { labelService } from '../services/labelService';
import { taskService } from '../services/taskService';
import type { LabelRequest, LabelResponse, TaskResponse } from '../types/api';
import { formatDisplayDate } from '../utils/dateUtils';

const COLOR_PRESETS = [
  '#6366f1',
  '#3b82f6',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
];

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

interface LabelFormErrors {
  name?: string;
  color?: string;
  form?: string;
}

const PRIORITY_BADGE_CLASSES: Record<TaskResponse['priority'], string> = {
  URGENT:
    'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  HIGH:
    'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  MEDIUM:
    'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  LOW:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

export function LabelsPage() {
  const tasksContext = useContext(TasksContext);

  const [labels, setLabels] = useState<LabelResponse[]>([]);
  const [selectedLabelId, setSelectedLabelId] = useState<number | null>(null);
  const [matchingTasks, setMatchingTasks] = useState<TaskResponse[]>([]);

  const [isLoadingLabels, setIsLoadingLabels] = useState(true);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [labelsError, setLabelsError] = useState<string | null>(null);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLabel, setEditingLabel] = useState<LabelResponse | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [formErrors, setFormErrors] = useState<LabelFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<LabelResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchLabels = useCallback(async () => {
    setIsLoadingLabels(true);
    setLabelsError(null);
    try {
      const data = await labelService.getLabels();
      setLabels(data);
    } catch (err) {
      setLabelsError(extractApiErrorMessage(err, 'Failed to load labels.'));
    } finally {
      setIsLoadingLabels(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    labelService
      .getLabels()
      .then((data) => {
        if (!active) return;
        setLabels(data);
        setLabelsError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLabelsError(extractApiErrorMessage(err, 'Failed to load labels.'));
      })
      .finally(() => {
        if (active) setIsLoadingLabels(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadTasksByLabel = useCallback(async (labelId: number) => {
    setSelectedLabelId(labelId);
    setIsLoadingTasks(true);
    setTasksError(null);
    try {
      const page = await taskService.getTasks({ labelId, size: 100 });
      setMatchingTasks(page.content);
    } catch (err) {
      setTasksError(extractApiErrorMessage(err, 'Failed to load tasks for this label.'));
      setMatchingTasks([]);
    } finally {
      setIsLoadingTasks(false);
    }
  }, []);

  const selectedLabel = useMemo(
    () => labels.find((label) => label.id === selectedLabelId) ?? null,
    [labels, selectedLabelId],
  );

  function openCreateModal() {
    setEditingLabel(null);
    setName('');
    setColor('#6366f1');
    setFormErrors({});
    setIsModalOpen(true);
  }

  function openEditModal(label: LabelResponse) {
    setEditingLabel(label);
    setName(label.name);
    setColor(label.color || '#6366f1');
    setFormErrors({});
    setIsModalOpen(true);
  }

  async function handleSaveLabel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    const trimmedColor = color.trim();

    const nextErrors: LabelFormErrors = {};
    if (!trimmedName) {
      nextErrors.name = 'Label name is required.';
    } else if (trimmedName.length > 80) {
      nextErrors.name = 'Label name must be at most 80 characters.';
    }
    if (!HEX_COLOR_REGEX.test(trimmedColor)) {
      nextErrors.color = 'Color must be a valid hex value like #6366f1.';
    }

    if (nextErrors.name || nextErrors.color) {
      setFormErrors(nextErrors);
      return;
    }

    const payload: LabelRequest = {
      name: trimmedName,
      color: trimmedColor,
    };

    setIsSubmitting(true);
    setFormErrors({});
    try {
      if (editingLabel) {
        const updated = await labelService.updateLabel(editingLabel.id, payload);
        setLabels((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        );
        setSuccessMessage(`Label "${updated.name}" updated.`);
      } else {
        const created = await labelService.createLabel(payload);
        setLabels((prev) => [created, ...prev]);
        setSuccessMessage(`Label "${created.name}" created.`);
      }
      setIsModalOpen(false);
      if (tasksContext?.refreshTasks) {
        void tasksContext.refreshTasks();
      }
    } catch (err) {
      setFormErrors({
        form: extractApiErrorMessage(err, 'Failed to save label.'),
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setLabelsError(null);
    try {
      await labelService.deleteLabel(deleteTarget.id);
      setLabels((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      if (selectedLabelId === deleteTarget.id) {
        setSelectedLabelId(null);
        setMatchingTasks([]);
      }
      setSuccessMessage(`Label "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      if (tasksContext?.refreshTasks) {
        void tasksContext.refreshTasks();
      }
    } catch (err) {
      setLabelsError(extractApiErrorMessage(err, 'Failed to delete label.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Labels"
        subtitle="Create color-coded tags and filter tasks across projects by label."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchLabels()}
              disabled={isLoadingLabels}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoadingLabels ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New label</span>
            </Button>
          </>
        }
      />

      {labelsError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{labelsError}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void fetchLabels()}>
            Retry
          </Button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-300 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoadingLabels ? (
        <div aria-busy="true" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : labels.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
            <Tag className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            No labels created yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Create labels like Urgent, Frontend, or Deep Work to quickly slice your tasks.
          </p>
          <div className="mt-5">
            <Button onClick={openCreateModal}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create first label</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {labels.map((label) => {
            const isSelected = selectedLabelId === label.id;
            return (
              <div
                key={label.id}
                className={[
                  'flex items-center justify-between gap-3 rounded-2xl border bg-white p-4 shadow-2xs transition-all dark:bg-slate-900',
                  isSelected
                    ? 'border-indigo-600 ring-1 ring-indigo-600 dark:border-indigo-400 dark:ring-indigo-400'
                    : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700',
                ].join(' ')}
              >
                <button
                  type="button"
                  onClick={() => void loadTasksByLabel(label.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer group"
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-2xs"
                    style={{ backgroundColor: label.color || '#6366f1' }}
                  >
                    <Tag className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                      {label.name}
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      {isSelected ? 'Filtering tasks' : 'Click to view tasks'}
                    </span>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(label)}
                    aria-label={`Edit label ${label.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(label)}
                    aria-label={`Delete label ${label.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Filtered Tasks for Selected Label */}
      {selectedLabel && (
        <section
          aria-labelledby="selected-label-tasks-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-white"
                style={{ backgroundColor: selectedLabel.color || '#6366f1' }}
              >
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                {selectedLabel.name}
              </span>
              <h2
                id="selected-label-tasks-heading"
                className="text-base font-semibold text-slate-900 dark:text-white"
              >
                Matching tasks ({matchingTasks.length})
              </h2>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSelectedLabelId(null);
                setMatchingTasks([]);
              }}
            >
              Clear filter
            </Button>
          </div>

          {tasksError && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <span>{tasksError}</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void loadTasksByLabel(selectedLabel.id)}
              >
                Retry
              </Button>
            </div>
          )}

          {isLoadingTasks ? (
            <div aria-busy="true" className="space-y-2.5">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : matchingTasks.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No tasks are currently tagged with &ldquo;{selectedLabel.name}&rdquo;.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {matchingTasks.map((task) => {
                const isCompleted = task.status === 'COMPLETED';
                return (
                  <li
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {isCompleted ? (
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="h-5 w-5 shrink-0 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0">
                        <p
                          className={[
                            'truncate text-sm font-medium',
                            isCompleted
                              ? 'text-slate-400 line-through dark:text-slate-500'
                              : 'text-slate-900 dark:text-white',
                          ].join(' ')}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {task.projectName ? `${task.projectName} • ` : ''}
                          Status: {task.status.replace('_', ' ')}
                          {task.dueDate ? ` • Due ${formatDisplayDate(task.dueDate)}` : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className={[
                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        PRIORITY_BADGE_CLASSES[task.priority],
                      ].join(' ')}
                    >
                      {task.priority}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Create / Edit Label Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isSubmitting) setIsModalOpen(false);
        }}
        title={editingLabel ? 'Edit label' : 'Create label'}
        description="Choose a concise label name and color badge."
        size="sm"
      >
        <form onSubmit={(e) => void handleSaveLabel(e)} noValidate className="space-y-4">
          {formErrors.form && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formErrors.form}
            </div>
          )}

          <Input
            label="Label name"
            name="name"
            required
            placeholder="e.g. Urgent, Frontend, Design"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (formErrors.name) setFormErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={formErrors.name}
          />

          <div>
            <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Color
            </span>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {COLOR_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  aria-label={`Select color ${preset}`}
                  onClick={() => {
                    setColor(preset);
                    if (formErrors.color) setFormErrors((prev) => ({ ...prev, color: undefined }));
                  }}
                  className={[
                    'h-7 w-7 rounded-full border-2 transition-transform cursor-pointer',
                    color.toLowerCase() === preset.toLowerCase()
                      ? 'scale-110 border-slate-900 dark:border-white'
                      : 'border-transparent',
                  ].join(' ')}
                  style={{ backgroundColor: preset }}
                />
              ))}
              <input
                type="text"
                aria-label="Label hex color"
                value={color}
                onChange={(event) => {
                  setColor(event.target.value);
                  if (formErrors.color) setFormErrors((prev) => ({ ...prev, color: undefined }));
                }}
                className="ml-1 w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
            {formErrors.color && (
              <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                {formErrors.color}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? 'Saving...'
                : editingLabel
                  ? 'Save changes'
                  : 'Create label'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Label Confirmation */}
      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete label?"
        message={
          deleteTarget
            ? `Are you sure you want to delete the "${deleteTarget.name}" label? It will be removed from any tasks currently using it.`
            : ''
        }
        confirmLabel="Delete label"
        isLoading={isDeleting}
      />
    </div>
  );
}
