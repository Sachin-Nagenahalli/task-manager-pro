import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Columns3,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { KanbanBoard } from '../components/kanban/KanbanBoard';
import { KanbanTaskModal } from '../components/kanban/KanbanTaskModal';
import {
  KANBAN_COLUMNS,
  KANBAN_PRIORITY_STYLES,
} from '../components/kanban/kanbanConstants';
import { Header } from '../components/layout/Header';
import { extractApiErrorMessage } from '../services/apiClient';
import { labelService } from '../services/labelService';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import type {
  LabelResponse,
  ProjectResponse,
  TaskPriority,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../types/api';

const PRIORITIES: TaskPriority[] = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

export function KanbanPage() {
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [labels, setLabels] = useState<LabelResponse[]>([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [reloadVersion, setReloadVersion] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [modalDefaultStatus, setModalDefaultStatus] = useState<TaskStatus>('TODO');

  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    taskService
      .getTasks({
        size: 200,
        sortBy: 'position',
        sortDir: 'asc',
      })
      .then((response) => {
        if (cancelled) return;
        setTasks(response.content);
        setErrorMessage(null);
        setIsLoading(false);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setErrorMessage(
          extractApiErrorMessage(error, 'Failed to load Kanban tasks.'),
        );
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadVersion]);

  function handleReload() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadVersion((v) => v + 1);
  }

  useEffect(() => {
    let mounted = true;
    async function loadMetadata() {
      const [projectsResult, labelsResult] = await Promise.allSettled([
        projectService.getProjects(),
        labelService.getLabels(),
      ]);
      if (!mounted) return;
      if (projectsResult.status === 'fulfilled') {
        setProjects(projectsResult.value);
      }
      if (labelsResult.status === 'fulfilled') {
        setLabels(labelsResult.value);
      }
    }
    void loadMetadata();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (query) {
        const matchesTitle = task.title.toLowerCase().includes(query);
        const matchesDesc = task.description?.toLowerCase().includes(query) ?? false;
        if (!matchesTitle && !matchesDesc) return false;
      }

      if (projectFilter === 'NONE') {
        if (task.projectId !== null) return false;
      } else if (projectFilter !== 'ALL') {
        if (String(task.projectId) !== projectFilter) return false;
      }

      if (priorityFilter !== 'ALL' && task.priority !== priorityFilter) {
        return false;
      }

      return true;
    });
  }, [tasks, searchQuery, projectFilter, priorityFilter]);

  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, TaskResponse[]> = {
      BACKLOG: [],
      TODO: [],
      IN_PROGRESS: [],
      REVIEW: [],
      COMPLETED: [],
    };

    for (const task of filteredTasks) {
      grouped[task.status].push(task);
    }

    for (const status of Object.keys(grouped) as TaskStatus[]) {
      grouped[status].sort((a, b) => a.position - b.position);
    }

    return grouped;
  }, [filteredTasks]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || projectFilter !== 'ALL' || priorityFilter !== 'ALL';

  function resetFilters() {
    setSearchQuery('');
    setProjectFilter('ALL');
    setPriorityFilter('ALL');
  }

  function openCreateModal(status: TaskStatus = 'TODO') {
    setEditingTask(null);
    setModalDefaultStatus(status);
    setIsModalOpen(true);
  }

  function openEditModal(task: TaskResponse) {
    setEditingTask(task);
    setModalDefaultStatus(task.status);
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setEditingTask(null);
  }

  async function handleSaveTask(payload: TaskRequest, taskId?: number) {
    if (taskId) {
      const updated = await taskService.updateTask(taskId, payload);
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setSuccessMessage(`Updated "${updated.title}".`);
    } else {
      const created = await taskService.createTask(payload);
      setTasks((prev) => [...prev, created]);
      setSuccessMessage(`Added "${created.title}".`);
    }
  }

  async function handleMoveTask(
    taskId: number,
    newStatus: TaskStatus,
    position?: number,
  ) {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.status === newStatus) {
      return;
    }

    const previousTasks = tasks;
    const nextPosition = position ?? tasksByStatus[newStatus].length;
    const targetColumnLabel =
      KANBAN_COLUMNS.find((col) => col.status === newStatus)?.label ?? newStatus;

    setErrorMessage(null);
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId
          ? {
              ...item,
              status: newStatus,
              position: nextPosition,
              completedAt:
                newStatus === 'COMPLETED'
                  ? (item.completedAt ?? new Date().toISOString())
                  : null,
            }
          : item,
      ),
    );
    setLiveAnnouncement(`Moved "${targetTask.title}" to ${targetColumnLabel}.`);

    try {
      const updated = await taskService.updateTaskStatus(
        taskId,
        newStatus,
        nextPosition,
      );
      setTasks((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setTasks(previousTasks);
      setLiveAnnouncement('');
      setErrorMessage(
        extractApiErrorMessage(
          error,
          `Failed to move "${targetTask.title}". Reverted to previous column.`,
        ),
      );
    }
  }

  async function handleConfirmDelete() {
    if (!taskPendingDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await taskService.deleteTask(taskPendingDelete.id);
      setTasks((prev) => prev.filter((item) => item.id !== taskPendingDelete.id));
      setSuccessMessage(`Deleted "${taskPendingDelete.title}".`);
      setTaskPendingDelete(null);
    } catch (error) {
      setTaskPendingDelete(null);
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to delete task.'),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Kanban Board"
        subtitle="Organize deliverables across workflow columns with drag-and-drop."
        actions={
          <Button onClick={() => openCreateModal('TODO')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Task</span>
          </Button>
        }
      />

      {/* Filter Bar */}
      <section
        aria-label="Filter Kanban board"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 lg:flex-row lg:items-center lg:justify-between"
      >
        <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="relative flex items-center">
            <Search
              className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(event) => setProjectFilter(event.target.value)}
            className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="ALL">All projects</option>
            <option value="NONE">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={String(project.id)}>
                {project.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(event) => setPriorityFilter(event.target.value)}
            className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
          >
            <option value="ALL">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {KANBAN_PRIORITY_STYLES[p].label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing{' '}
            <strong className="font-semibold text-slate-900 dark:text-slate-100">
              {filteredTasks.length}
            </strong>{' '}
            of {tasks.length} tasks
          </span>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </Button>
          )}
        </div>
      </section>

      {/* Screen reader live announcements for drag/move */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Feedback banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleReload}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload</span>
            </Button>
            <button
              type="button"
              aria-label="Dismiss error"
              onClick={() => setErrorMessage(null)}
              className="rounded-lg p-1 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setSuccessMessage(null)}
            className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {!isLoading && !errorMessage && tasks.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-4 dark:border-slate-700 dark:bg-slate-900/70 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Columns3 className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Your Kanban board is empty
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create your first task or add one directly to any workflow column.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => openCreateModal('TODO')}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Create first task</span>
          </Button>
        </div>
      )}

      <KanbanBoard
        tasksByStatus={tasksByStatus}
        isLoading={isLoading}
        onMoveTask={(taskId, newStatus, position) =>
          void handleMoveTask(taskId, newStatus, position)
        }
        onAddTaskInColumn={(status) => openCreateModal(status)}
        onEditTask={openEditModal}
        onDeleteTask={setTaskPendingDelete}
      />

      <KanbanTaskModal
        key={editingTask ? `edit-${editingTask.id}` : `new-${modalDefaultStatus}`}
        isOpen={isModalOpen}
        onClose={closeModal}
        task={editingTask}
        defaultStatus={modalDefaultStatus}
        projects={projects}
        labels={labels}
        onSave={handleSaveTask}
      />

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
