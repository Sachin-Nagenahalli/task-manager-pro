import { CheckSquare, Plus, SearchX } from 'lucide-react';
import type { TaskResponse, TaskStatus } from '../../types/api';
import { Button } from '../common/Button';
import { TaskCard } from './TaskCard';

export interface TaskListProps {
  tasks: TaskResponse[];
  totalTasksCount: number;
  isLoading?: boolean;
  onToggleStatus: (id: number) => void;
  onStatusChange?: (id: number, status: TaskStatus) => void;
  onEdit: (task: TaskResponse) => void;
  onDelete: (task: TaskResponse) => void;
  onCreateTask: () => void;
  onResetFilters: () => void;
  selectable?: boolean;
  selectedIds?: ReadonlySet<number>;
  onSelectChange?: (id: number, selected: boolean) => void;
}

export function TaskList({
  tasks,
  totalTasksCount,
  isLoading = false,
  onToggleStatus,
  onStatusChange,
  onEdit,
  onDelete,
  onCreateTask,
  onResetFilters,
  selectable = false,
  selectedIds,
  onSelectChange,
}: TaskListProps) {
  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading tasks">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="h-4 w-2/5 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="mt-3 h-3 w-3/4 rounded bg-slate-100 dark:bg-slate-800/70" />
            <div className="mt-4 flex gap-2">
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800/70" />
              <div className="h-5 w-16 rounded-full bg-slate-100 dark:bg-slate-800/70" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (totalTasksCount === 0 && tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
          <CheckSquare className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          No tasks yet
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          Create your first task to start organizing priorities, due dates, projects, and subtasks.
        </p>
        <div className="mt-6">
          <Button onClick={onCreateTask}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create your first task</span>
          </Button>
        </div>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <SearchX className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          No matching tasks
        </h2>
        <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
          Try adjusting your search query or clearing your active status, priority, project, or label filters.
        </p>
        <div className="mt-6">
          <Button variant="secondary" onClick={onResetFilters}>
            Clear all filters
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-label="Task list">
      {tasks.map((task) => (
        <TaskCard
          key={task.id}
          task={task}
          onToggleStatus={onToggleStatus}
          onStatusChange={onStatusChange}
          onEdit={onEdit}
          onDelete={onDelete}
          selectable={selectable}
          selected={selectedIds?.has(task.id) ?? false}
          onSelectChange={onSelectChange}
        />
      ))}
    </div>
  );
}
