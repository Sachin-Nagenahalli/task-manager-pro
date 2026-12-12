import { useContext, useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { AlertCircle, CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { TasksContext } from '../../context/contexts';
import type {
  LabelResponse,
  ProjectResponse,
  SubtaskDto,
  TaskPriority,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../../types/api';
import { Button } from '../common/Button';
import { Input } from '../common/Input';

export interface TaskFormProps {
  initialTask?: TaskResponse | null;
  projects?: ProjectResponse[];
  labels?: LabelResponse[];
  defaultProjectId?: number | null;
  defaultDueDate?: string;
  defaultStatus?: TaskStatus;
  isSubmitting?: boolean;
  onSubmit: (data: TaskRequest) => void | Promise<void>;
  onCancel: () => void;
}

const PRIORITY_OPTIONS: { value: TaskPriority; label: string; activeClass: string }[] = [
  {
    value: 'LOW',
    label: 'Low',
    activeClass:
      'border-slate-500 bg-slate-100 text-slate-800 ring-1 ring-slate-500 dark:border-slate-400 dark:bg-slate-800 dark:text-slate-100',
  },
  {
    value: 'MEDIUM',
    label: 'Medium',
    activeClass:
      'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300',
  },
  {
    value: 'HIGH',
    label: 'High',
    activeClass:
      'border-amber-600 bg-amber-50 text-amber-800 ring-1 ring-amber-600 dark:border-amber-400 dark:bg-amber-950/50 dark:text-amber-300',
  },
  {
    value: 'URGENT',
    label: 'Urgent',
    activeClass:
      'border-rose-600 bg-rose-50 text-rose-700 ring-1 ring-rose-600 dark:border-rose-400 dark:bg-rose-950/50 dark:text-rose-300',
  },
];

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'BACKLOG', label: 'Backlog' },
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'COMPLETED', label: 'Completed' },
];

function formatTimeForInput(dueTime: string | null | undefined): string {
  if (!dueTime) return '';
  return dueTime.length >= 5 ? dueTime.slice(0, 5) : dueTime;
}

export function TaskForm({
  initialTask,
  projects,
  labels,
  defaultProjectId = null,
  defaultDueDate = '',
  defaultStatus = 'TODO',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const tasksContext = useContext(TasksContext);
  const availableProjects = projects ?? tasksContext?.projects ?? [];
  const availableLabels = labels ?? tasksContext?.labels ?? [];

  const descriptionId = useId();
  const projectSelectId = useId();
  const dueDateId = useId();
  const dueTimeId = useId();
  const statusId = useId();
  const subtaskInputId = useId();

  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'MEDIUM');
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? defaultStatus);
  const [projectId, setProjectId] = useState<string>(
    initialTask?.projectId !== undefined && initialTask.projectId !== null
      ? String(initialTask.projectId)
      : defaultProjectId !== null
        ? String(defaultProjectId)
        : '',
  );
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ?? defaultDueDate);
  const [dueTime, setDueTime] = useState(formatTimeForInput(initialTask?.dueTime));
  const [selectedLabelIds, setSelectedLabelIds] = useState<number[]>(
    initialTask?.labels.map((label) => label.id) ?? [],
  );
  const [subtasks, setSubtasks] = useState<SubtaskDto[]>(
    initialTask?.subtasks.map((sub, idx) => ({
      id: sub.id,
      title: sub.title,
      completed: Boolean(sub.completed),
      position: sub.position ?? idx,
    })) ?? [],
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [titleError, setTitleError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | undefined>();
  const [localSubmitting, setLocalSubmitting] = useState(false);

  const busy = isSubmitting || localSubmitting;

  function validateTitle(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Task title is required.';
    }
    if (trimmed.length < 2) {
      return 'Task title must be at least 2 characters.';
    }
    if (trimmed.length > 200) {
      return 'Task title must be 200 characters or fewer.';
    }
    return undefined;
  }

  function toggleLabel(labelId: number) {
    setSelectedLabelIds((prev) =>
      prev.includes(labelId) ? prev.filter((id) => id !== labelId) : [...prev, labelId],
    );
  }

  function handleAddSubtask() {
    const trimmed = newSubtaskTitle.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      {
        title: trimmed,
        completed: false,
        position: prev.length,
      },
    ]);
    setNewSubtaskTitle('');
  }

  function handleSubtaskKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAddSubtask();
    }
  }

  function handleToggleSubtask(index: number) {
    setSubtasks((prev) =>
      prev.map((sub, idx) =>
        idx === index ? { ...sub, completed: !sub.completed } : sub,
      ),
    );
  }

  function handleRemoveSubtask(index: number) {
    setSubtasks((prev) =>
      prev.filter((_, idx) => idx !== index).map((sub, idx) => ({ ...sub, position: idx })),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateTitle(title);
    if (error) {
      setTitleError(error);
      return;
    }

    setFormError(undefined);
    setLocalSubmitting(true);
    try {
      const payload: TaskRequest = {
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        status,
        dueDate: dueDate || null,
        dueTime: dueTime || null,
        projectId: projectId === '' ? null : Number(projectId),
        labelIds: selectedLabelIds,
        subtasks: subtasks
          .filter((item) => item.title.trim().length > 0)
          .map((item, idx) => ({
            ...(item.id !== undefined ? { id: item.id } : {}),
            title: item.title.trim(),
            completed: Boolean(item.completed),
            position: idx,
          })),
      };

      await onSubmit(payload);
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Failed to save task. Please try again.';
      setFormError(message);
    } finally {
      setLocalSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {formError}
        </div>
      )}

      <Input
        label="Task title"
        name="title"
        required
        autoFocus
        disabled={busy}
        maxLength={200}
        placeholder="e.g. Review sprint deliverables"
        value={title}
        onChange={(event) => {
          setTitle(event.target.value);
          if (titleError) {
            setTitleError(undefined);
          }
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
          disabled={busy}
          maxLength={4000}
          placeholder="Add context, acceptance criteria, or notes..."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Priority
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {PRIORITY_OPTIONS.map((option) => {
            const isSelected = priority === option.value;
            return (
              <label
                key={option.value}
                className={[
                  'flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-all',
                  isSelected
                    ? option.activeClass
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                ].join(' ')}
              >
                <input
                  type="radio"
                  name="priority"
                  value={option.value}
                  checked={isSelected}
                  disabled={busy}
                  onChange={() => setPriority(option.value)}
                  className="sr-only"
                />
                <span>{option.label}</span>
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
            disabled={busy}
            onChange={(event) => setStatus(event.target.value as TaskStatus)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={projectSelectId}
            className="text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Project
          </label>
          <select
            id={projectSelectId}
            name="projectId"
            value={projectId}
            disabled={busy}
            onChange={(event) => setProjectId(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">No project (Inbox)</option>
            {availableProjects.map((project) => (
              <option key={project.id} value={String(project.id)}>
                {project.name}
                {project.archived ? ' (Archived)' : ''}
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
            Due date
          </label>
          <input
            id={dueDateId}
            type="date"
            name="dueDate"
            value={dueDate}
            disabled={busy}
            onChange={(event) => setDueDate(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={dueTimeId}
            className="text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            Due time <span className="text-xs font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id={dueTimeId}
            type="time"
            name="dueTime"
            value={dueTime}
            disabled={busy}
            onChange={(event) => setDueTime(event.target.value)}
            className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Multi-label selector */}
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
          Labels
        </span>
        {availableLabels.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No labels created yet. You can manage labels from the Labels page.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Task labels">
            {availableLabels.map((label) => {
              const selected = selectedLabelIds.includes(label.id);
              return (
                <button
                  key={label.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={selected}
                  onClick={() => toggleLabel(label.id)}
                  className={[
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                    selected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-200'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                  ].join(' ')}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: label.color }}
                    aria-hidden="true"
                  />
                  <span>{label.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Subtasks editor */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor={subtaskInputId}
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Subtasks{' '}
          {subtasks.length > 0 && (
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
              ({subtasks.filter((s) => s.completed).length}/{subtasks.length} done)
            </span>
          )}
        </label>

        <div className="flex items-center gap-2">
          <input
            id={subtaskInputId}
            type="text"
            value={newSubtaskTitle}
            disabled={busy}
            placeholder="Add a subtask step..."
            onChange={(event) => setNewSubtaskTitle(event.target.value)}
            onKeyDown={handleSubtaskKeyDown}
            className="min-h-10 flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={busy || !newSubtaskTitle.trim()}
            onClick={handleAddSubtask}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add</span>
          </Button>
        </div>

        {subtasks.length > 0 && (
          <ul className="mt-1 space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 dark:border-slate-800 dark:bg-slate-800/40">
            {subtasks.map((subtask, index) => (
              <li
                key={subtask.id ?? `draft-${index}`}
                className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 text-sm shadow-2xs dark:bg-slate-900"
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggleSubtask(index)}
                  aria-label={
                    subtask.completed
                      ? `Mark subtask "${subtask.title}" incomplete`
                      : `Mark subtask "${subtask.title}" complete`
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                >
                  {subtask.completed ? (
                    <CheckSquare
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Square
                      className="h-4 w-4 shrink-0 text-slate-400"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={[
                      'truncate text-xs font-medium',
                      subtask.completed
                        ? 'text-slate-400 line-through dark:text-slate-500'
                        : 'text-slate-700 dark:text-slate-200',
                    ].join(' ')}
                  >
                    {subtask.title}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRemoveSubtask(index)}
                  aria-label={`Remove subtask "${subtask.title}"`}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {titleError && (
        <p className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Please resolve the highlighted field before saving.</span>
        </p>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Saving...' : initialTask ? 'Save changes' : 'Create task'}
        </Button>
      </div>
    </form>
  );
}
