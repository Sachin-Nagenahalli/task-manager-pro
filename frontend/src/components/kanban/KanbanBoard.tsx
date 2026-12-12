import { useState, type DragEvent } from 'react';
import { Plus } from 'lucide-react';
import type { TaskResponse, TaskStatus } from '../../types/api';
import { KanbanCard } from './KanbanCard';
import { KANBAN_COLUMNS } from './kanbanConstants';

export interface KanbanBoardProps {
  tasksByStatus: Record<TaskStatus, TaskResponse[]>;
  isLoading: boolean;
  onMoveTask: (taskId: number, newStatus: TaskStatus, position?: number) => void;
  onAddTaskInColumn: (status: TaskStatus) => void;
  onEditTask: (task: TaskResponse) => void;
  onDeleteTask: (task: TaskResponse) => void;
}

export function KanbanBoard({
  tasksByStatus,
  isLoading,
  onMoveTask,
  onAddTaskInColumn,
  onEditTask,
  onDeleteTask,
}: KanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  function handleDragOver(event: DragEvent<HTMLElement>, status: TaskStatus) {
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
    if (dragOverColumn !== status) {
      setDragOverColumn(status);
    }
  }

  function handleDragLeave(event: DragEvent<HTMLElement>, status: TaskStatus) {
    const related = event.relatedTarget as Node | null;
    if (related && event.currentTarget.contains(related)) {
      return;
    }
    if (dragOverColumn === status) {
      setDragOverColumn(null);
    }
  }

  function handleDrop(event: DragEvent<HTMLElement>, targetStatus: TaskStatus) {
    event.preventDefault();
    const rawId = event.dataTransfer?.getData('text/plain');
    const parsedId = rawId ? Number(rawId) : draggedTaskId;

    setDragOverColumn(null);
    setDraggedTaskId(null);

    if (!parsedId || Number.isNaN(parsedId)) {
      return;
    }

    const targetTasks = tasksByStatus[targetStatus] ?? [];
    onMoveTask(parsedId, targetStatus, targetTasks.length);
  }

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading Kanban board"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        {KANBAN_COLUMNS.map((col) => (
          <div
            key={col.status}
            className="flex min-h-96 flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60"
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="h-4 w-24 animate-pulse rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-5 w-8 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="space-y-3">
              <div className="h-28 animate-pulse rounded-xl bg-white dark:bg-slate-800/80" />
              <div className="h-24 animate-pulse rounded-xl bg-white dark:bg-slate-800/80" />
            </div>
          </div>
        ))}
        <span className="sr-only">Loading Kanban board...</span>
      </div>
    );
  }

  return (
    <div
      data-testid="kanban-board"
      className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      {KANBAN_COLUMNS.map((column) => {
        const columnTasks = tasksByStatus[column.status] ?? [];
        const isDropTarget = dragOverColumn === column.status;

        return (
          <section
            key={column.status}
            data-testid={`kanban-column-${column.status}`}
            aria-label={`${column.label} column`}
            onDragOver={(event) => handleDragOver(event, column.status)}
            onDragLeave={(event) => handleDragLeave(event, column.status)}
            onDrop={(event) => handleDrop(event, column.status)}
            className={[
              'flex min-h-[26rem] flex-col rounded-2xl border border-t-4 p-3 transition-colors duration-150',
              column.headerBorderClass,
              isDropTarget
                ? 'border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-500/40 dark:border-indigo-500 dark:bg-indigo-950/30'
                : 'border-slate-200 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-900/60',
            ].join(' ')}
          >
            {/* Column header */}
            <div className="mb-3 flex items-start justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${column.dotClass}`} />
                  <h2 className="truncate text-sm font-bold text-slate-900 dark:text-white">
                    {column.label}
                  </h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${column.badgeClass}`}
                  >
                    {columnTasks.length}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {column.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onAddTaskInColumn(column.status)}
                aria-label={`Add task to ${column.label}`}
                title={`Add task to ${column.label}`}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400 cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Cards list */}
            <div className="flex flex-1 flex-col gap-2.5">
              {columnTasks.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-3 py-8 text-center dark:border-slate-800">
                  <p className="text-xs font-medium text-slate-400 dark:text-slate-500">
                    No tasks in {column.label}
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddTaskInColumn(column.status)}
                    className="mt-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-indigo-600 transition-colors hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add task</span>
                  </button>
                </div>
              ) : (
                columnTasks.map((task) => (
                  <KanbanCard
                    key={task.id}
                    task={task}
                    isDragging={draggedTaskId === task.id}
                    onDragStart={setDraggedTaskId}
                    onDragEnd={() => {
                      setDraggedTaskId(null);
                      setDragOverColumn(null);
                    }}
                    onMoveStatus={(taskId, newStatus) =>
                      onMoveTask(
                        taskId,
                        newStatus,
                        (tasksByStatus[newStatus] ?? []).length,
                      )
                    }
                    onEdit={onEditTask}
                    onDelete={onDeleteTask}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
