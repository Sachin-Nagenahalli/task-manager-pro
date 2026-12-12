import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  Plus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { Header } from '../components/layout/Header';
import { TaskCard } from '../components/tasks/TaskCard';
import { TaskForm } from '../components/tasks/TaskForm';
import { useTasks } from '../hooks/useTasks';
import { extractApiErrorMessage } from '../services/apiClient';
import { taskService } from '../services/taskService';
import type { TaskPriority, TaskRequest, TaskResponse, TaskStatus } from '../types/api';
import {
  formatDisplayDate,
  getRelativeIsoDate,
  getTodayIsoDate,
} from '../utils/dateUtils';

function formatGroupHeading(isoDate: string): string {
  const today = getTodayIsoDate();
  const tomorrow = getRelativeIsoDate(1);
  if (isoDate === today) {
    return `Today — ${formatDisplayDate(isoDate)}`;
  }
  if (isoDate === tomorrow) {
    return `Tomorrow — ${formatDisplayDate(isoDate)}`;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (match) {
    const localDate = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
    );
    const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(
      localDate,
    );
    return `${weekday} — ${formatDisplayDate(isoDate)}`;
  }
  return formatDisplayDate(isoDate);
}

export function UpcomingPage() {
  const {
    projects,
    labels,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStatus,
  } = useTasks();

  const [upcomingTasks, setUpcomingTasks] = useState<TaskResponse[]>([]);
  const [projectFilter, setProjectFilter] = useState<number | 'all'>('all');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadUpcoming = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await taskService.getTasks({
        dueFilter: 'upcoming',
        projectId: projectFilter === 'all' ? undefined : projectFilter,
        priority: priorityFilter === 'all' ? undefined : priorityFilter,
        sortBy: 'dueDate',
        sortDir: 'asc',
        size: 200,
      });
      setUpcomingTasks(response.content);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load upcoming tasks.'));
    } finally {
      setIsLoading(false);
    }
  }, [projectFilter, priorityFilter]);

  useEffect(() => {
    let cancelled = false;
    taskService
      .getTasks({
        dueFilter: 'upcoming',
        projectId: projectFilter === 'all' ? undefined : projectFilter,
        priority: priorityFilter === 'all' ? undefined : priorityFilter,
        sortBy: 'dueDate',
        sortDir: 'asc',
        size: 200,
      })
      .then((response) => {
        if (cancelled) return;
        setUpcomingTasks(response.content);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Failed to load upcoming tasks.'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectFilter, priorityFilter]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  const groupedByDate = useMemo(() => {
    const map = new Map<string, TaskResponse[]>();
    for (const task of upcomingTasks) {
      const key = task.dueDate ?? 'UNSCHEDULED';
      const existing = map.get(key) ?? [];
      existing.push(task);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [upcomingTasks]);

  const hasActiveFilters = projectFilter !== 'all' || priorityFilter !== 'all';

  async function handleFormSubmit(data: TaskRequest) {
    if (editingTask) {
      await updateTask(editingTask.id, data);
      showNotice('Task updated.');
    } else {
      await createTask(data);
      showNotice('Upcoming task created.');
    }
    setIsFormOpen(false);
    setEditingTask(null);
    await loadUpcoming();
  }

  async function handleToggle(id: number) {
    try {
      await toggleTaskStatus(id);
      showNotice('Task completion updated.');
      await loadUpcoming();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to toggle task status.'));
    }
  }

  async function handleStatusChange(id: number, status: TaskStatus) {
    try {
      await updateTaskStatus(id, status);
      showNotice('Task status updated.');
      await loadUpcoming();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update task status.'));
    }
  }

  async function handleConfirmDelete() {
    if (!taskPendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteTask(taskPendingDelete.id);
      setTaskPendingDelete(null);
      showNotice('Task deleted.');
      await loadUpcoming();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Upcoming"
        subtitle="Plan ahead with future deliverables grouped chronologically by due date."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void loadUpcoming()}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button
              onClick={() => {
                setEditingTask(null);
                setIsFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Schedule Task</span>
            </Button>
          </>
        }
      />

      {/* Project & Priority Filter Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="upcoming-project-filter"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Filter by project
            </label>
            <select
              id="upcoming-project-filter"
              value={projectFilter === 'all' ? 'all' : String(projectFilter)}
              onChange={(event) =>
                setProjectFilter(
                  event.target.value === 'all' ? 'all' : Number(event.target.value),
                )
              }
              className="min-h-10 min-w-44 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={String(project.id)}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="upcoming-priority-filter"
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Filter by priority
            </label>
            <select
              id="upcoming-priority-filter"
              value={priorityFilter}
              onChange={(event) =>
                setPriorityFilter(event.target.value as TaskPriority | 'all')
              }
              className="min-h-10 min-w-40 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">
              {upcomingTasks.length}
            </strong>{' '}
            upcoming {upcomingTasks.length === 1 ? 'task' : 'tasks'}
          </span>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setProjectFilter('all');
                setPriorityFilter('all');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadUpcoming()}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4" aria-busy="true" aria-label="Loading upcoming tasks">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <CalendarRange className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            No upcoming tasks found
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {hasActiveFilters
              ? 'Try clearing your project or priority filter to view all scheduled tasks.'
              : 'Schedule tasks with future due dates to see your day-by-day plan here.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasActiveFilters && (
              <Button
                variant="secondary"
                onClick={() => {
                  setProjectFilter('all');
                  setPriorityFilter('all');
                }}
              >
                Clear filters
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingTask(null);
                setIsFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Schedule a task</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([dateKey, dayTasks]) => (
            <section
              key={dateKey}
              aria-label={`Tasks due ${dateKey}`}
              className="space-y-3"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {dateKey === 'UNSCHEDULED'
                    ? 'Unscheduled'
                    : formatGroupHeading(dateKey)}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                  {dayTasks.length} {dayTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              <div className="space-y-3">
                {dayTasks.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onToggleStatus={(id) => void handleToggle(id)}
                    onStatusChange={(id, status) => void handleStatusChange(id, status)}
                    onEdit={(selected) => {
                      setEditingTask(selected);
                      setIsFormOpen(true);
                    }}
                    onDelete={setTaskPendingDelete}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? 'Edit Upcoming Task' : 'Schedule Upcoming Task'}
      >
        <TaskForm
          key={editingTask?.id ?? 'new-upcoming-task'}
          initialTask={editingTask}
          projects={projects}
          labels={labels}
          defaultDueDate={getRelativeIsoDate(1)}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setIsFormOpen(false);
            setEditingTask(null);
          }}
        />
      </Modal>

      <ConfirmDialog
        isOpen={taskPendingDelete !== null}
        onClose={() => setTaskPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete task?"
        message={`Are you sure you want to delete "${taskPendingDelete?.title ?? ''}"? This action cannot be undone.`}
        confirmLabel="Delete task"
        isLoading={isDeleting}
      />
    </div>
  );
}
