import type { DragEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckSquare,
  Flag,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { TaskResponse, TaskStatus } from '../../types/api';
import { formatDisplayDate, getTodayIsoDate } from '../../utils/dateUtils';
import { KANBAN_COLUMNS, KANBAN_PRIORITY_STYLES } from './kanbanConstants';

export interface KanbanCardProps {
  task: TaskResponse;
  isDragging: boolean;
  onDragStart: (taskId: number) => void;
  onDragEnd: () => void;
  onMoveStatus: (taskId: number, newStatus: TaskStatus) => void;
  onEdit: (task: TaskResponse) => void;
  onDelete: (task: TaskResponse) => void;
}

export function KanbanCard({
  task,
  isDragging,
  onDragStart,
  onDragEnd,
  onMoveStatus,
  onEdit,
  onDelete,
}: KanbanCardProps) {
  const priorityStyle = KANBAN_PRIORITY_STYLES[task.priority];
  const isCompleted = task.status === 'COMPLETED';
  const todayIso = getTodayIsoDate();
  const isOverdue =
    !isCompleted && (task.overdue || Boolean(task.dueDate && task.dueDate < todayIso));

  const completedSubtasks = task.subtasks.filter((sub) => sub.completed).length;

  function handleDragStart(event: DragEvent<HTMLElement>) {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', String(task.id));
    }
    onDragStart(task.id);
  }

  return (
    <article
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      data-testid={`kanban-card-${task.id}`}
      className={[
        'group rounded-xl border bg-white p-3.5 shadow-2xs transition-all duration-150',
        'hover:border-slate-300 hover:shadow-sm dark:bg-slate-900 dark:hover:border-slate-700',
        isDragging ? 'opacity-50 ring-2 ring-indigo-500' : '',
        isOverdue
          ? 'border-rose-200 dark:border-rose-900/70'
          : 'border-slate-200 dark:border-slate-800',
      ].join(' ')}
    >
      {/* Top bar: drag grip + project pill + actions */}
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            aria-hidden="true"
            title="Drag to move column"
            className="inline-flex cursor-grab items-center text-slate-400 active:cursor-grabbing dark:text-slate-500"
          >
            <GripVertical className="h-4 w-4" />
          </span>

          {task.projectName ? (
            <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: task.projectColor ?? '#6366f1' }}
              />
              <span className="truncate">{task.projectName}</span>
            </span>
          ) : (
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              No project
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={`Edit "${task.title}"`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={`Delete "${task.title}"`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-2 focus-visible:outline-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Title & Description */}
      <h3
        className={[
          'text-sm font-semibold leading-snug',
          isCompleted
            ? 'text-slate-400 line-through dark:text-slate-500'
            : 'text-slate-900 dark:text-slate-100',
        ].join(' ')}
      >
        {task.title}
      </h3>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {task.description}
        </p>
      )}

      {/* Badges: priority, due date, overdue, subtasks */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px]">
        <span
          className={[
            'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold',
            priorityStyle.badgeClass,
          ].join(' ')}
        >
          <Flag className="h-2.5 w-2.5" aria-hidden="true" />
          <span>{priorityStyle.label}</span>
        </span>

        {task.dueDate && (
          <span
            className={[
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium',
              isOverdue
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
            ].join(' ')}
          >
            {isOverdue ? (
              <AlertTriangle className="h-2.5 w-2.5" aria-hidden="true" />
            ) : (
              <Calendar className="h-2.5 w-2.5" aria-hidden="true" />
            )}
            <span>{formatDisplayDate(task.dueDate)}</span>
          </span>
        )}

        {task.subtasks.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <CheckSquare className="h-2.5 w-2.5" aria-hidden="true" />
            <span>
              {completedSubtasks}/{task.subtasks.length}
            </span>
          </span>
        )}
      </div>

      {/* Labels */}
      {task.labels.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {task.labels.map((label) => (
            <span
              key={label.id}
              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: label.color || '#6366f1' }}
              />
              <span>{label.name}</span>
            </span>
          ))}
        </div>
      )}

      {/* Accessible status move dropdown for keyboard & mobile */}
      <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <label className="sr-only" htmlFor={`move-status-${task.id}`}>
          Move &ldquo;{task.title}&rdquo; to column
        </label>
        <select
          id={`move-status-${task.id}`}
          aria-label={`Move "${task.title}" to column`}
          value={task.status}
          onChange={(event) => onMoveStatus(task.id, event.target.value as TaskStatus)}
          className="min-h-8 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
        >
          {KANBAN_COLUMNS.map((col) => (
            <option key={col.status} value={col.status}>
              Move to: {col.label}
            </option>
          ))}
        </select>
      </div>
    </article>
  );
}
