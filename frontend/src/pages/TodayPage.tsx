import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Plus,
  RefreshCw,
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
import { formatDisplayDate, getTodayIsoDate } from '../utils/dateUtils';

const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: 'URGENT', label: 'Urgent' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

export function TodayPage() {
  const {
    projects,
    labels,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStatus,
  } = useTasks();

  const [todayTasks, setTodayTasks] = useState<TaskResponse[]>([]);
  const [overdueTasks, setOverdueTasks] = useState<TaskResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const todayIso = getTodayIsoDate();

  const loadTodayData = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [todayRes, overdueRes] = await Promise.all([
        taskService.getTasks({
          dueFilter: 'today',
          sortBy: 'priority',
          sortDir: 'desc',
          size: 100,
        }),
        taskService.getTasks({
          dueFilter: 'overdue',
          sortBy: 'dueDate',
          sortDir: 'asc',
          size: 100,
        }),
      ]);
      setTodayTasks(todayRes.content);
      setOverdueTasks(overdueRes.content);
    } catch (err) {
      setError(extractApiErrorMessage(err, "Failed to load today's tasks."));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      taskService.getTasks({
        dueFilter: 'today',
        sortBy: 'priority',
        sortDir: 'desc',
        size: 100,
      }),
      taskService.getTasks({
        dueFilter: 'overdue',
        sortBy: 'dueDate',
        sortDir: 'asc',
        size: 100,
      }),
    ])
      .then(([todayRes, overdueRes]) => {
        if (cancelled) return;
        setTodayTasks(todayRes.content);
        setOverdueTasks(overdueRes.content);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, "Failed to load today's tasks."));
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
  }, []);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  const completedTodayCount = useMemo(
    () => todayTasks.filter((t) => t.status === 'COMPLETED').length,
    [todayTasks],
  );

  async function handleFormSubmit(data: TaskRequest) {
    if (editingTask) {
      await updateTask(editingTask.id, data);
      showNotice('Task updated.');
    } else {
      await createTask(data);
      showNotice('Task scheduled for today.');
    }
    setIsFormOpen(false);
    setEditingTask(null);
    await loadTodayData();
  }

  async function handleToggle(id: number) {
    try {
      await toggleTaskStatus(id);
      showNotice('Task completion toggled.');
      await loadTodayData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to toggle task status.'));
    }
  }

  async function handleStatusChange(id: number, status: TaskStatus) {
    try {
      await updateTaskStatus(id, status);
      showNotice('Task status updated.');
      await loadTodayData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update status.'));
    }
  }

  async function handlePriorityChange(task: TaskResponse, priority: TaskPriority) {
    try {
      await updateTask(task.id, {
        title: task.title,
        description: task.description ?? undefined,
        status: task.status,
        priority,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        projectId: task.projectId,
        labelIds: task.labels.map((l) => l.id),
        subtasks: task.subtasks,
      });
      showNotice(`Priority updated to ${priority.toLowerCase()}.`);
      await loadTodayData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update priority.'));
    }
  }

  async function handleRescheduleToday(task: TaskResponse) {
    try {
      await updateTask(task.id, {
        title: task.title,
        description: task.description ?? undefined,
        status: task.status,
        priority: task.priority,
        dueDate: todayIso,
        dueTime: task.dueTime,
        projectId: task.projectId,
        labelIds: task.labels.map((l) => l.id),
        subtasks: task.subtasks,
      });
      showNotice(`Rescheduled "${task.title}" to today.`);
      await loadTodayData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to reschedule task.'));
    }
  }

  async function handleConfirmDelete() {
    if (!taskPendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteTask(taskPendingDelete.id);
      setTaskPendingDelete(null);
      showNotice('Task deleted.');
      await loadTodayData();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setIsDeleting(false);
    }
  }

  function renderTaskItem(task: TaskResponse, isOverdueSection: boolean) {
    return (
      <div key={task.id} className="space-y-2">
        <TaskCard
          task={task}
          onToggleStatus={(id) => void handleToggle(id)}
          onStatusChange={(id, status) => void handleStatusChange(id, status)}
          onEdit={(selected) => {
            setEditingTask(selected);
            setIsFormOpen(true);
          }}
          onDelete={setTaskPendingDelete}
        />
        <div className="flex flex-wrap items-center justify-end gap-2 px-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Priority:</span>
            <select
              aria-label={`Set priority for "${task.title}"`}
              value={task.priority}
              onChange={(event) =>
                void handlePriorityChange(task, event.target.value as TaskPriority)
              }
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {PRIORITY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {isOverdueSection && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void handleRescheduleToday(task)}
            >
              Reschedule to today
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Header
        title="Today"
        subtitle={`Focus list for ${formatDisplayDate(todayIso)} — including overdue items needing attention.`}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void loadTodayData()}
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
              <span>Add Task for Today</span>
            </Button>
          </>
        }
      />

      {/* Summary strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Due Today
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums dark:text-white">
            {todayTasks.length}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-2xs dark:border-rose-900/60 dark:bg-rose-950/20">
          <p className="text-xs font-medium text-rose-700 dark:text-rose-300">
            Overdue
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-700 tabular-nums dark:text-rose-300">
            {overdueTasks.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 shadow-2xs dark:border-emerald-900/60 dark:bg-emerald-950/20">
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
            Completed Today
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums dark:text-emerald-300">
            {completedTodayCount}
          </p>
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
          <Button variant="secondary" size="sm" onClick={() => void loadTodayData()}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading today's tasks">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Overdue Section */}
          {overdueTasks.length > 0 && (
            <section aria-labelledby="overdue-heading" className="space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className="h-5 w-5 text-rose-600 dark:text-rose-400"
                  aria-hidden="true"
                />
                <h2
                  id="overdue-heading"
                  className="text-base font-semibold text-rose-700 dark:text-rose-300"
                >
                  Overdue ({overdueTasks.length})
                </h2>
              </div>
              <div className="space-y-3">
                {overdueTasks.map((task) => renderTaskItem(task, true))}
              </div>
            </section>
          )}

          {/* Today's Tasks Section */}
          <section aria-labelledby="today-tasks-heading" className="space-y-3">
            <h2
              id="today-tasks-heading"
              className="text-base font-semibold text-slate-900 dark:text-white"
            >
              Scheduled for Today ({todayTasks.length})
            </h2>

            {todayTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center dark:border-slate-700 dark:bg-slate-900">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <CalendarCheck className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Nothing else due today
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                  Add a focused task for today or pull one in from your Upcoming list.
                </p>
                <div className="mt-5">
                  <Button
                    onClick={() => {
                      setEditingTask(null);
                      setIsFormOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Schedule Task for Today</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {todayTasks.map((task) => renderTaskItem(task, false))}
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? 'Edit Task' : 'New Task for Today'}
      >
        <TaskForm
          key={editingTask?.id ?? 'new-today-task'}
          initialTask={editingTask}
          projects={projects}
          labels={labels}
          defaultDueDate={todayIso}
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
