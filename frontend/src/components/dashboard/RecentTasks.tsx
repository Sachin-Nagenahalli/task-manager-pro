import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Circle,
  Plus,
} from 'lucide-react';
import type { TaskPriority, TaskResponse } from '../../types/api';
import { formatDisplayDate, getTodayIsoDate } from '../../utils/dateUtils';
import { Button } from '../common/Button';

export interface RecentTasksProps {
  tasks: TaskResponse[];
  onToggleStatus: (id: number) => void;
  onCreateTask: () => void;
  title?: string;
  subtitle?: string;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  URGENT: 'Urgent',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

function isTaskOverdue(task: TaskResponse): boolean {
  if (task.status === 'COMPLETED') return false;
  if (task.overdue) return true;
  if (!task.dueDate) return false;
  return task.dueDate < getTodayIsoDate();
}

export function RecentTasks({
  tasks,
  onToggleStatus,
  onCreateTask,
  title = 'Upcoming Deadlines',
  subtitle = 'Quickly toggle progress or jump to full management',
}: RecentTasksProps) {
  return (
    <section
      aria-labelledby="recent-tasks-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2
            id="recent-tasks-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            {title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          <span>View all</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center dark:border-slate-800">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No upcoming deadlines or tasks to display.
          </p>
          <div className="mt-4">
            <Button size="sm" onClick={onCreateTask}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Task</span>
            </Button>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => {
            const isCompleted = task.status === 'COMPLETED';
            const overdue = isTaskOverdue(task);

            return (
              <li
                key={task.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleStatus(task.id)}
                    aria-label={
                      isCompleted
                        ? `Mark "${task.title}" as incomplete`
                        : `Mark "${task.title}" as completed`
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:hover:bg-indigo-950/60 cursor-pointer"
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

                  <div className="min-w-0">
                    <p
                      className={[
                        'truncate text-sm font-medium',
                        isCompleted
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100',
                      ].join(' ')}
                    >
                      {task.title}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        {task.projectColor && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: task.projectColor }}
                            aria-hidden="true"
                          />
                        )}
                        <span>{task.projectName ?? 'Inbox'}</span>
                      </span>
                      <span aria-hidden="true">•</span>
                      <span>{PRIORITY_LABELS[task.priority] ?? task.priority}</span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 text-xs">
                  {overdue && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      <span>Overdue</span>
                    </span>
                  )}
                  <span className="hidden items-center gap-1 text-slate-500 dark:text-slate-400 sm:inline-flex">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{formatDisplayDate(task.dueDate ?? '')}</span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
