import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Circle,
  Clock,
  Flag,
  FolderKanban,
  ListChecks,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { TaskPriority, TaskResponse, TaskStatus } from '../../types/api';
import { formatDisplayDate, getTodayIsoDate } from '../../utils/dateUtils';

export interface TaskCardProps {
  task: TaskResponse;
  onToggleStatus: (id: number) => void;
  onStatusChange?: (id: number, status: TaskStatus) => void;
  onEdit: (task: TaskResponse) => void;
  onDelete: (task: TaskResponse) => void;
  selectable?: boolean;
  selected?: boolean;
  onSelectChange?: (id: number, selected: boolean) => void;
}

const PRIORITY_STYLES: Record<TaskPriority, { badge: string; label: string }> = {
  URGENT: {
    badge:
      'border-rose-300 bg-rose-100 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
    label: 'Urgent',
  },
  HIGH: {
    badge:
      'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
    label: 'High',
  },
  MEDIUM: {
    badge:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    label: 'Medium',
  },
  LOW: {
    badge:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    label: 'Low',
  },
};

const STATUS_STYLES: Record<TaskStatus, { badge: string; label: string }> = {
  BACKLOG: {
    badge:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    label: 'Backlog',
  },
  TODO: {
    badge:
      'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-300',
    label: 'To Do',
  },
  IN_PROGRESS: {
    badge:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    label: 'In Progress',
  },
  REVIEW: {
    badge:
      'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900/60 dark:bg-violet-950/40 dark:text-violet-300',
    label: 'Review',
  },
  COMPLETED: {
    badge:
      'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300',
    label: 'Completed',
  },
};

const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'BACKLOG', label: 'Backlog' },
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'COMPLETED', label: 'Completed' },
];

function isTaskOverdue(task: TaskResponse): boolean {
  if (task.status === 'COMPLETED') return false;
  if (task.overdue) return true;
  if (!task.dueDate) return false;
  return task.dueDate < getTodayIsoDate();
}

export function TaskCard({
  task,
  onToggleStatus,
  onStatusChange,
  onEdit,
  onDelete,
  selectable = false,
  selected = false,
  onSelectChange,
}: TaskCardProps) {
  const isCompleted = task.status === 'COMPLETED';
  const overdue = isTaskOverdue(task);
  const priorityStyle = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.MEDIUM;
  const statusStyle = STATUS_STYLES[task.status] ?? STATUS_STYLES.TODO;

  const totalSubtasks = task.subtasks?.length ?? 0;
  const completedSubtasks =
    task.subtasks?.filter((sub) => Boolean(sub.completed)).length ?? 0;

  return (
    <article
      className={[
        'group rounded-2xl border bg-white p-4 shadow-2xs transition-all duration-150 sm:p-5',
        'hover:border-slate-300 hover:shadow-sm dark:bg-slate-900 dark:hover:border-slate-700',
        selected
          ? 'border-indigo-500 ring-1 ring-indigo-500/40 dark:border-indigo-400'
          : overdue
            ? 'border-rose-200 dark:border-rose-900/70'
            : 'border-slate-200 dark:border-slate-800',
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        {selectable && (
          <input
            type="checkbox"
            checked={selected}
            onChange={(event) => onSelectChange?.(task.id, event.target.checked)}
            aria-label={`Select task "${task.title}"`}
            className="mt-2 h-4 w-4 shrink-0 rounded border-slate-300 accent-indigo-600 cursor-pointer"
          />
        )}

        <button
          type="button"
          onClick={() => onToggleStatus(task.id)}
          aria-label={
            isCompleted
              ? `Mark "${task.title}" as incomplete`
              : `Mark "${task.title}" as completed`
          }
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-950/60 cursor-pointer"
        >
          {isCompleted ? (
            <CheckCircle2
              className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
          ) : (
            <Circle className="h-5 w-5" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2
              className={[
                'text-base font-semibold leading-snug',
                isCompleted
                  ? 'text-slate-400 line-through dark:text-slate-500'
                  : 'text-slate-900 dark:text-slate-100',
              ].join(' ')}
            >
              {task.title}
            </h2>

            <div className="flex items-center gap-1.5">
              {onStatusChange && (
                <select
                  aria-label={`Change status for "${task.title}"`}
                  value={task.status}
                  onChange={(event) =>
                    onStatusChange(task.id, event.target.value as TaskStatus)
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => onEdit(task)}
                aria-label={`Edit task "${task.title}"`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(task)}
                aria-label={`Delete task "${task.title}"`}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {task.description && (
            <p
              className={[
                'mt-1.5 text-sm leading-relaxed',
                isCompleted
                  ? 'text-slate-400 dark:text-slate-500'
                  : 'text-slate-600 dark:text-slate-300',
              ].join(' ')}
            >
              {task.description}
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-2 text-xs">
            {/* Status badge */}
            <span
              className={[
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium',
                statusStyle.badge,
              ].join(' ')}
            >
              {isCompleted ? (
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <Clock className="h-3 w-3" aria-hidden="true" />
              )}
              <span>{statusStyle.label}</span>
            </span>

            {/* Overdue indicator */}
            {overdue && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                <span>Overdue</span>
              </span>
            )}

            {/* Priority badge */}
            <span
              className={[
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium',
                priorityStyle.badge,
              ].join(' ')}
            >
              <Flag className="h-3 w-3" aria-hidden="true" />
              <span>{priorityStyle.label}</span>
            </span>

            {/* Project chip */}
            {task.projectName && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200">
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: task.projectColor ?? '#6366f1' }}
                  aria-hidden="true"
                />
                <FolderKanban className="h-3 w-3 text-slate-400" aria-hidden="true" />
                <span>{task.projectName}</span>
              </span>
            )}

            {/* Label chips */}
            {task.labels?.map((label) => (
              <span
                key={label.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: label.color }}
                  aria-hidden="true"
                />
                <span>{label.name}</span>
              </span>
            ))}

            {/* Subtask progress */}
            {totalSubtasks > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                <ListChecks className="h-3 w-3 text-indigo-500" aria-hidden="true" />
                <span className="tabular-nums">
                  {completedSubtasks}/{totalSubtasks} subtasks
                </span>
              </span>
            )}

            {/* Dates */}
            <span
              className={[
                'ml-auto inline-flex items-center gap-1.5 font-medium',
                overdue
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400',
              ].join(' ')}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {task.dueDate
                  ? `Due ${formatDisplayDate(task.dueDate)}${task.dueTime ? ` · ${task.dueTime.slice(0, 5)}` : ''}`
                  : 'No due date'}
              </span>
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
