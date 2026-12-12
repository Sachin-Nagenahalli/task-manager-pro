import { useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import type {
  LabelResponse,
  ProjectResponse,
  TaskPriority,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../../types/api';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';
import { KANBAN_COLUMNS, KANBAN_PRIORITY_STYLES } from './kanbanConstants';

export interface KanbanTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: TaskResponse | null;
  defaultStatus: TaskStatus;
  projects: ProjectResponse[];
  labels: LabelResponse[];
  onSave: (payload: TaskRequest, taskId?: number) => Promise<void>;
}

const PRIORITIES: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export function KanbanTaskModal({
  isOpen,
  onClose,
  task,
  defaultStatus,
  projects,
  labels,
  onSave,
}: KanbanTaskModalProps) {
  const descriptionId = useId();
  const statusId = useId();
  const projectIdField = useId();
  const dueDateId = useId();
  const dueTimeId = useId();

  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? defaultStatus);
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'MEDIUM');
  const [dueDate, setDueDate] = useState(task?.dueDate ?? '');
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

  const isEditing = task !== null;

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
    const error = validateTitle(title);
    if (error) {
      setTitleError(error);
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
    } catch (err) {
      setSubmitError(extractApiErrorMessage(err, 'Unable to save task.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Edit Kanban Task' : 'Create Kanban Task'}
      description={
        isEditing
          ? 'Update task details, column status, priority, or deadline.'
          : 'Add a new card directly to your workflow board.'
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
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
          placeholder="e.g. Implement OAuth token refresh"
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
            placeholder="Add acceptance criteria or implementation notes..."
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Priority
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PRIORITIES.map((item) => {
              const isSelected = priority === item;
              const style = KANBAN_PRIORITY_STYLES[item];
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
                  <span className={`h-2 w-2 rounded-full ${style.dotClass}`} />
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
              Column / Status
            </label>
            <select
              id={statusId}
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as TaskStatus)}
              className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {KANBAN_COLUMNS.map((col) => (
                <option key={col.status} value={col.status}>
                  {col.label}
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor={dueDateId}
              className="text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Due date (optional)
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

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting
              ? 'Saving...'
              : isEditing
                ? 'Save changes'
                : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
