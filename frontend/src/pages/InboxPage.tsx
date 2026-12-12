import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Inbox,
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
import type { TaskRequest, TaskResponse, TaskStatus } from '../types/api';

const SECTION_TABS: { value: 'ALL' | TaskStatus; label: string }[] = [
  { value: 'ALL', label: 'All sections' },
  { value: 'BACKLOG', label: 'Backlog' },
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REVIEW', label: 'Review' },
];

export function InboxPage() {
  const {
    projects,
    labels,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStatus,
  } = useTasks();

  const [inboxTasks, setInboxTasks] = useState<TaskResponse[]>([]);
  const [activeSection, setActiveSection] = useState<'ALL' | TaskStatus>('ALL');
  const [sortBy, setSortBy] = useState<'createdAt' | 'dueDate' | 'priority'>('createdAt');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadInbox = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await taskService.getTasks({
        dueFilter: 'inbox',
        sortBy,
        sortDir: sortBy === 'dueDate' ? 'asc' : 'desc',
        size: 100,
      });
      setInboxTasks(response.content);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load Inbox tasks.'));
    } finally {
      setIsLoading(false);
    }
  }, [sortBy]);

  useEffect(() => {
    let cancelled = false;
    taskService
      .getTasks({
        dueFilter: 'inbox',
        sortBy,
        sortDir: sortBy === 'dueDate' ? 'asc' : 'desc',
        size: 100,
      })
      .then((response) => {
        if (cancelled) return;
        setInboxTasks(response.content);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Failed to load Inbox tasks.'));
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
  }, [sortBy]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  const visibleTasks = useMemo(() => {
    if (activeSection === 'ALL') return inboxTasks;
    return inboxTasks.filter((task) => task.status === activeSection);
  }, [inboxTasks, activeSection]);

  async function handleFormSubmit(data: TaskRequest) {
    if (editingTask) {
      await updateTask(editingTask.id, data);
      showNotice(
        data.projectId
          ? 'Task updated and moved to project.'
          : 'Inbox task updated.',
      );
    } else {
      await createTask(data);
      showNotice('Task added.');
    }
    setIsFormOpen(false);
    setEditingTask(null);
    await loadInbox();
  }

  async function handleToggle(id: number) {
    try {
      await toggleTaskStatus(id);
      showNotice('Task status updated.');
      await loadInbox();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to toggle task status.'));
    }
  }

  async function handleStatusChange(id: number, status: TaskStatus) {
    try {
      await updateTaskStatus(id, status);
      showNotice(`Moved task to ${status.replace('_', ' ').toLowerCase()}.`);
      await loadInbox();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update task status.'));
    }
  }

  async function handleQuickAssignProject(task: TaskResponse, projectIdValue: string) {
    if (!projectIdValue) return;
    try {
      await updateTask(task.id, {
        title: task.title,
        description: task.description ?? undefined,
        status: task.status,
        priority: task.priority,
        dueDate: task.dueDate,
        dueTime: task.dueTime,
        projectId: Number(projectIdValue),
        labelIds: task.labels.map((l) => l.id),
        subtasks: task.subtasks,
      });
      showNotice('Task assigned to project.');
      await loadInbox();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to assign project.'));
    }
  }

  async function handleConfirmDelete() {
    if (!taskPendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteTask(taskPendingDelete.id);
      setTaskPendingDelete(null);
      showNotice('Task deleted.');
      await loadInbox();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Inbox"
        subtitle="Capture unassigned tasks here, then prioritize, schedule, or move them into projects."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void loadInbox()}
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
              <span>Add Inbox Task</span>
            </Button>
          </>
        }
      />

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
          <Button variant="secondary" size="sm" onClick={() => void loadInbox()}>
            Retry
          </Button>
        </div>
      )}

      {/* Section tabs & sort bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Inbox sections">
          {SECTION_TABS.map((tab) => {
            const active = activeSection === tab.value;
            const count =
              tab.value === 'ALL'
                ? inboxTasks.length
                : inboxTasks.filter((t) => t.status === tab.value).length;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSection(tab.value)}
                className={[
                  'inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                ].join(' ')}
              >
                <span>{tab.label}</span>
                <span
                  className={[
                    'rounded-full px-1.5 py-0.5 text-[11px] tabular-nums',
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-600 dark:bg-slate-900 dark:text-slate-300',
                  ].join(' ')}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <label htmlFor="inbox-sort" className="font-medium text-slate-500 dark:text-slate-400">
            Sort:
          </label>
          <select
            id="inbox-sort"
            value={sortBy}
            onChange={(event) =>
              setSortBy(event.target.value as 'createdAt' | 'dueDate' | 'priority')
            }
            className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="createdAt">Newest first</option>
            <option value="dueDate">Due date</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading inbox tasks">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : visibleTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Inbox className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            {inboxTasks.length === 0 ? 'Inbox zero!' : 'No tasks in this section'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {inboxTasks.length === 0
              ? 'All unassigned tasks are organized or completed. Capture a quick task whenever an idea strikes.'
              : 'Switch sections or add a new unassigned task.'}
          </p>
          <div className="mt-6">
            <Button
              onClick={() => {
                setEditingTask(null);
                setIsFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Capture Inbox Task</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleTasks.map((task) => (
            <div key={task.id} className="space-y-2">
              <TaskCard
                task={task}
                onToggleStatus={handleToggle}
                onStatusChange={handleStatusChange}
                onEdit={(selected) => {
                  setEditingTask(selected);
                  setIsFormOpen(true);
                }}
                onDelete={setTaskPendingDelete}
              />
              {projects.length > 0 && (
                <div className="flex flex-wrap items-center justify-end gap-2 px-2">
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                    <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Move to project:</span>
                  </span>
                  <select
                    aria-label={`Assign project for "${task.title}"`}
                    defaultValue=""
                    onChange={(event) => {
                      void handleQuickAssignProject(task, event.target.value);
                    }}
                    className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <option value="" disabled>
                      Select project...
                    </option>
                    {projects
                      .filter((p) => !p.archived)
                      .map((project) => (
                        <option key={project.id} value={String(project.id)}>
                          {project.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? 'Edit Inbox Task' : 'New Inbox Task'}
        description="Set priority, due date, labels, subtasks, or assign to a project."
      >
        <TaskForm
          key={editingTask?.id ?? 'new-inbox-task'}
          initialTask={editingTask}
          projects={projects}
          labels={labels}
          defaultProjectId={null}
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
