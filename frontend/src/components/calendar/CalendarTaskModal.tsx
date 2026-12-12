import { useId, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Trash2,
} from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import type {
  LabelResponse,
  ProjectResponse,
  TaskPriority,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';
import { Button } from '../common/Button';
import { ConfirmDialog } from '../common/ConfirmDialog';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import {
  PRIORITY_STYLES,
  STATUS_LABELS,
  isCalendarTaskOverdue,
} from './calendarUtils';

export interface CalendarTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: TaskResponse | null;
  defaultDueDate?: string;
  projects: ProjectResponse[];
  labels: LabelResponse[];
  onSave: (payload: TaskRequest, taskId?: number) => Promise<void>;
  onToggleCompletion?: (task: TaskResponse) => Promise<void>;
  onDelete?: (task: TaskResponse) => Promise<void>;
}

const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];
const STATUSES: TaskStatus[] = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED'];

export function CalendarTaskModal({
  isOpen,
  onClose,
  task,
  defaultDueDate,
  projects,
  labels,
  onSave,
  onToggleCompletion,
  onDelete,
}: CalendarTaskModalProps) {
  const descriptionId = useId();
  const statusId = useId();
  const dueDateId = useId();
  const dueTimeId = useId();
  const projectIdField = useId();

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? 'TODO');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'MEDIUM');
  const [dueDate, setDueDate] = useState(
    task?.dueDate ?? defaultDueDate ?? getTodayIsoDate(),
  );
  const [dueTime, setDueTime] = useState(task?.dueTime ? task.dueTime.slice(0, 5) : '');
  const [projectId, setProjectId] = useState<string>(
    task?.projectId ? String(task.projectId) : '',
  );
  const [selectedLabelIds, setSelectedLabelIds] = useState<number[]>(
    task?.labels.map((label) => label.id) ?? [],
  );

  const [titleError, setTitleError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const isEditing = task !== null;
  const isCompleted = task?.status === 'COMPLETED';
  const overdue = task ? isCalendarTaskOverdue(task, getTodayIsoDate()) : false;

  function validateTitle(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Task title is required.';
    }
    if (trimmed.length < 2) {
      return 'Task title must be at least 2 characters.';
    }
    if (trimmed.length > 120) {
      return 'Task title must be 120 characters or fewer.';
    }
    return undefined;
  }

  function toggleLabel(labelId: number) {
    setSelectedLabelIds((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId],
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateTitle(title);
    if (validationError) {
      setTitleError(validationError);
      return;
    }

    setSubmitError(null);
    setIsSubmitting(true);
    try {
      const payload: TaskRequest = {
        title: title.trim(),
        description: description.trim() || undefined,
        status,
        priority,
        dueDate: dueDate || null,
        dueTime: dueTime ? `${dueTime}:00` : null,
        projectId: projectId ? Number(projectId) : null,
        labelIds: selectedLabelIds,
      };
      await onSave(payload, task?.id);
      onClose();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Unable to save task.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleToggle() {
    if (!task || !onToggleCompletion) return;
    setSubmitError(null);
    setIsToggling(true);
    try {
      await onToggleCompletion(task);
      onClose();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Unable to toggle task status.'));
    } finally {
      setIsToggling(false);
    }
  }

  async function handleConfirmDelete() {
    if (!task || !onDelete) return;
    setSubmitError(null);
    setIsDeleting(true);
    try {
      await onDelete(task);
      setIsDeleteConfirmOpen(false);
      onClose();
    } catch (error) {
      setIsDeleteConfirmOpen(false);
      setSubmitError(extractApiErrorMessage(error, 'Unable to delete task.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        title={isEditing ? 'Task Details & Reschedule' : 'Create Scheduled Task'}
        description={
          isEditing
            ? 'Edit details, reschedule the due date, or toggle completion.'
            : 'Schedule a new task onto your calendar.'
        }
        size="lg"
      >
        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
          {isEditing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-800/60">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200">
                  <Calendar className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                  <span>{STATUS_LABELS[task.status]}</span>
                </span>
                {overdue && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700 dark:bg-rose-950/70 dark:text-rose-300">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>Overdue</span>
                  </span>
                )}
                {task.projectName && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: task.projectColor ?? '#6366f1' }}
                    />
                    <span>{task.projectName}</span>
                  </span>
                )}
              </div>

              {onToggleCompletion && (
                <Button
                  type="button"
                  size="sm"
                  variant={isCompleted ? 'secondary' : 'primary'}
                  disabled={isToggling || isSubmitting}
                  onClick={handleToggle}
                >
                  {isCompleted ? (
                    <>
                      <Circle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isToggling ? 'Updating...' : 'Reopen task'}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isToggling ? 'Updating...' : 'Mark complete'}</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <Input
            label="Task title"
            name="title"
            required
            autoFocus
            maxLength={120}
            placeholder="e.g. Finalize Q4 release checklist"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (titleError) setTitleError(undefined);
            }}
            onBlur={() => setTitleError(validateTitle(title))}
            error={titleError}
          />

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={descriptionId}
              className="text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Description
            </label>
            <textarea
              id={descriptionId}
              name="description"
              rows={3}
              maxLength={1000}
              placeholder="Add notes, links, or deliverables..."
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={dueDateId}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Due date
              </label>
              <input
                id={dueDateId}
                type="date"
                name="dueDate"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={dueTimeId}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Due time (optional)
              </label>
              <input
                id={dueTimeId}
                type="time"
                name="dueTime"
                value={dueTime}
                onChange={(event) => setDueTime(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Priority
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRIORITIES.map((item) => {
                const isSelected = priority === item;
                const style = PRIORITY_STYLES[item];
                return (
                  <label
                    key={item}
                    className={[
                      'flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all',
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                    ].join(' ')}
                  >
                    <input
                      type="radio"
                      name="priority"
                      value={item}
                      checked={isSelected}
                      onChange={() => setPriority(item)}
                      className="sr-only"
                    />
                    <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                    <span>{style.label}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={statusId}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Status
              </label>
              <select
                id={statusId}
                name="status"
                value={status}
                onChange={(event) => setStatus(event.target.value as TaskStatus)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor={projectIdField}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Project
              </label>
              <select
                id={projectIdField}
                name="projectId"
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={String(project.id)}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {labels.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Labels
              </span>
              <div className="flex flex-wrap gap-2">
                {labels.map((label) => {
                  const selected = selectedLabelIds.includes(label.id);
                  return (
                    <button
                      key={label.id}
                      type="button"
                      onClick={() => toggleLabel(label.id)}
                      aria-pressed={selected}
                      className={[
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer',
                        selected
                          ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                      ].join(' ')}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: label.color || '#6366f1' }}
                      />
                      <span>{label.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              {isEditing && onDelete && (
                <Button
                  type="button"
                  variant="ghost"
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  onClick={() => setIsDeleteConfirmOpen(true)}
                  disabled={isSubmitting || isToggling}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Delete</span>
                </Button>
              )}
            </div>

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={onClose}
                disabled={isSubmitting || isToggling}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={isSubmitting || isToggling}>
                {isSubmitting
                  ? 'Saving...'
                  : isEditing
                    ? 'Save changes'
                    : 'Create task'}
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete task?"
        message={`Are you sure you want to delete "${task?.title ?? ''}"? This action cannot be undone.`}
        confirmLabel="Delete task"
        isLoading={isDeleting}
      />
    </>
  );
}
