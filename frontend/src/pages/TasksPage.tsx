import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Kanban,
  List,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Modal } from '../components/common/Modal';
import { Header } from '../components/layout/Header';
import {
  TaskFilters,
  type TaskApiFilterState,
} from '../components/tasks/TaskFilters';
import { TaskForm } from '../components/tasks/TaskForm';
import { TaskList } from '../components/tasks/TaskList';
import { useTasks } from '../hooks/useTasks';
import { extractApiErrorMessage } from '../services/apiClient';
import { taskService } from '../services/taskService';
import type {
  PageResponse,
  TaskPriority,
  TaskQueryParams,
  TaskRequest,
  TaskResponse,
  TaskStatus,
} from '../types/api';
import { formatDisplayDate } from '../utils/dateUtils';

type ViewMode = 'list' | 'kanban' | 'agenda';

const DEFAULT_FILTERS: TaskApiFilterState = {
  search: '',
  status: 'all',
  priority: 'all',
  projectId: 'all',
  labelId: 'all',
  sort: 'createdAt:desc',
};

const KANBAN_COLUMNS: { status: TaskStatus; label: string; accent: string }[] = [
  { status: 'BACKLOG', label: 'Backlog', accent: 'border-t-slate-400' },
  { status: 'TODO', label: 'To Do', accent: 'border-t-sky-500' },
  { status: 'IN_PROGRESS', label: 'In Progress', accent: 'border-t-indigo-500' },
  { status: 'REVIEW', label: 'Review', accent: 'border-t-violet-500' },
  { status: 'COMPLETED', label: 'Completed', accent: 'border-t-emerald-500' },
];

const PRIORITY_DOTS: Record<TaskPriority, string> = {
  URGENT: 'bg-rose-500',
  HIGH: 'bg-amber-500',
  MEDIUM: 'bg-indigo-500',
  LOW: 'bg-slate-400',
};

export function TasksPage() {
  const {
    projects,
    labels,
    createTask,
    updateTask,
    deleteTask,
    toggleTaskStatus,
    updateTaskStatus,
    bulkUpdateTasks,
  } = useTasks();

  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [filters, setFilters] = useState<TaskApiFilterState>(DEFAULT_FILTERS);
  const [page, setPage] = useState(0);

  const [pageData, setPageData] = useState<PageResponse<TaskResponse>>({
    content: [],
    page: 0,
    size: 12,
    totalElements: 0,
    totalPages: 0,
    last: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [isBulkWorking, setIsBulkWorking] = useState(false);

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskResponse | null>(null);
  const [taskPendingDelete, setTaskPendingDelete] = useState<TaskResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const buildQueryParams = useCallback((): TaskQueryParams => {
    const [sortBy, sortDir] = filters.sort.split(':') as [
      TaskQueryParams['sortBy'],
      TaskQueryParams['sortDir'],
    ];

    return {
      search: filters.search.trim() || undefined,
      status:
        filters.status === 'all' || filters.status === 'overdue'
          ? undefined
          : filters.status,
      dueFilter: filters.status === 'overdue' ? 'overdue' : 'all',
      priority: filters.priority === 'all' ? undefined : filters.priority,
      projectId: filters.projectId === 'all' ? undefined : filters.projectId,
      labelId: filters.labelId === 'all' ? undefined : filters.labelId,
      sortBy,
      sortDir,
      page: viewMode === 'list' ? page : 0,
      size: viewMode === 'list' ? 12 : 100,
    };
  }, [filters, page, viewMode]);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await taskService.getTasks(buildQueryParams());
      setPageData(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to fetch tasks.'));
    } finally {
      setIsLoading(false);
    }
  }, [buildQueryParams]);

  useEffect(() => {
    let cancelled = false;
    taskService
      .getTasks(buildQueryParams())
      .then((data) => {
        if (cancelled) return;
        setPageData(data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Failed to fetch tasks.'));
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
  }, [buildQueryParams]);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  function handleFiltersChange(next: TaskApiFilterState) {
    setFilters(next);
    setPage(0);
    setSelectedIds(new Set());
  }

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(0);
    setSelectedIds(new Set());
  }, []);

  function handleSelectChange(id: number, selected: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (selected) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  const allOnPageSelected =
    pageData.content.length > 0 &&
    pageData.content.every((task) => selectedIds.has(task.id));

  function handleToggleSelectAll() {
    if (allOnPageSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pageData.content.map((t) => t.id)));
    }
  }

  async function handleFormSubmit(data: TaskRequest) {
    if (editingTask) {
      await updateTask(editingTask.id, data);
      showNotice('Task updated.');
    } else {
      await createTask(data);
      showNotice('Task created.');
    }
    setIsFormModalOpen(false);
    setEditingTask(null);
    await fetchTasks();
  }

  async function handleToggleStatus(id: number) {
    try {
      await toggleTaskStatus(id);
      showNotice('Task status updated.');
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to toggle task status.'));
    }
  }

  async function handleStatusChange(id: number, status: TaskStatus) {
    try {
      await updateTaskStatus(id, status);
      showNotice('Task status updated.');
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update task status.'));
    }
  }

  async function handleConfirmDelete() {
    if (!taskPendingDelete) return;
    setIsDeleting(true);
    try {
      await deleteTask(taskPendingDelete.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(taskPendingDelete.id);
        return next;
      });
      setTaskPendingDelete(null);
      showNotice('Task deleted.');
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete task.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleBulkComplete() {
    if (selectedIds.size === 0) return;
    setIsBulkWorking(true);
    try {
      await bulkUpdateTasks({
        taskIds: Array.from(selectedIds),
        status: 'COMPLETED',
      });
      showNotice(`Marked ${selectedIds.size} task(s) as completed.`);
      setSelectedIds(new Set());
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Bulk update failed.'));
    } finally {
      setIsBulkWorking(false);
    }
  }

  async function handleBulkPriority(priorityValue: string) {
    if (!priorityValue || selectedIds.size === 0) return;
    setIsBulkWorking(true);
    try {
      await bulkUpdateTasks({
        taskIds: Array.from(selectedIds),
        priority: priorityValue as TaskPriority,
      });
      showNotice(`Updated priority for ${selectedIds.size} task(s).`);
      setSelectedIds(new Set());
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Bulk priority update failed.'));
    } finally {
      setIsBulkWorking(false);
    }
  }

  async function handleBulkProject(projectValue: string) {
    if (!projectValue || selectedIds.size === 0) return;
    setIsBulkWorking(true);
    try {
      if (projectValue === 'CLEAR') {
        await bulkUpdateTasks({
          taskIds: Array.from(selectedIds),
          clearProject: true,
        });
      } else {
        await bulkUpdateTasks({
          taskIds: Array.from(selectedIds),
          projectId: Number(projectValue),
        });
      }
      showNotice(`Updated project for ${selectedIds.size} task(s).`);
      setSelectedIds(new Set());
      await fetchTasks();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Bulk project update failed.'));
    } finally {
      setIsBulkWorking(false);
    }
  }

  const agendaGroups = useMemo(() => {
    const groups = new Map<string, TaskResponse[]>();
    const sorted = [...pageData.content].sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
    for (const task of sorted) {
      const key = task.dueDate ?? 'NO_DUE_DATE';
      const existing = groups.get(key) ?? [];
      existing.push(task);
      groups.set(key, existing);
    }
    return Array.from(groups.entries());
  }, [pageData.content]);

  return (
    <div className="space-y-6">
      <Header
        title="My Tasks"
        subtitle="Create, filter, prioritize, and track deliverables across List, Kanban, and Agenda views."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="View mode"
              className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-2xs dark:border-slate-700 dark:bg-slate-900"
            >
              <button
                type="button"
                aria-pressed={viewMode === 'list'}
                onClick={() => setViewMode('list')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  viewMode === 'list'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                ].join(' ')}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
                <span>List</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'kanban'}
                onClick={() => setViewMode('kanban')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  viewMode === 'kanban'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                ].join(' ')}
              >
                <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kanban</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === 'agenda'}
                onClick={() => setViewMode('agenda')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  viewMode === 'agenda'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                ].join(' ')}
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Agenda</span>
              </button>
            </div>

            <Button
              onClick={() => {
                setEditingTask(null);
                setIsFormModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>New Task</span>
            </Button>
          </div>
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
          <Button variant="secondary" size="sm" onClick={() => void fetchTasks()}>
            Retry
          </Button>
        </div>
      )}

      <TaskFilters
        filters={filters}
        projects={projects}
        labels={labels}
        resultCount={pageData.content.length}
        totalCount={pageData.totalElements}
        onChange={handleFiltersChange}
        onReset={resetFilters}
      />

      {/* Bulk Action Bar (List view) */}
      {viewMode === 'list' && pageData.content.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={allOnPageSelected}
              onChange={handleToggleSelectAll}
              className="h-4 w-4 rounded border-slate-300 accent-indigo-600 cursor-pointer"
            />
            <span>
              {selectedIds.size > 0
                ? `${selectedIds.size} selected`
                : 'Select all on page'}
            </span>
          </label>

          {selectedIds.size > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={isBulkWorking}
                onClick={() => void handleBulkComplete()}
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Mark completed</span>
              </Button>

              <select
                aria-label="Bulk change priority"
                defaultValue=""
                disabled={isBulkWorking}
                onChange={(event) => {
                  void handleBulkPriority(event.target.value);
                  event.target.value = '';
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="" disabled>
                  Set priority...
                </option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>

              <select
                aria-label="Bulk move to project"
                defaultValue=""
                disabled={isBulkWorking}
                onChange={(event) => {
                  void handleBulkProject(event.target.value);
                  event.target.value = '';
                }}
                className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <option value="" disabled>
                  Move to project...
                </option>
                <option value="CLEAR">No project (Inbox)</option>
                {projects.map((project) => (
                  <option key={project.id} value={String(project.id)}>
                    {project.name}
                  </option>
                ))}
              </select>

              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSelectedIds(new Set())}
                disabled={isBulkWorking}
              >
                Clear
              </Button>
            </div>
          )}
        </div>
      )}

      {/* View Content */}
      {viewMode === 'list' && (
        <>
          <TaskList
            tasks={pageData.content}
            totalTasksCount={pageData.totalElements}
            isLoading={isLoading}
            onToggleStatus={(id) => void handleToggleStatus(id)}
            onStatusChange={(id, status) => void handleStatusChange(id, status)}
            onEdit={(task) => {
              setEditingTask(task);
              setIsFormModalOpen(true);
            }}
            onDelete={setTaskPendingDelete}
            onCreateTask={() => {
              setEditingTask(null);
              setIsFormModalOpen(true);
            }}
            onResetFilters={resetFilters}
            selectable
            selectedIds={selectedIds}
            onSelectChange={handleSelectChange}
          />

          {/* Pagination */}
          {pageData.totalPages > 1 && (
            <nav
              aria-label="Task pagination"
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <span>
                Page <strong>{pageData.page + 1}</strong> of{' '}
                <strong>{pageData.totalPages}</strong> ({pageData.totalElements} tasks)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pageData.page === 0 || isLoading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Previous</span>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pageData.last || isLoading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </nav>
          )}
        </>
      )}

      {viewMode === 'kanban' && (
        <div
          aria-label="Embedded Kanban board"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5"
        >
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = pageData.content.filter((t) => t.status === col.status);
            return (
              <section
                key={col.status}
                aria-label={`${col.label} column`}
                className={`flex flex-col rounded-2xl border border-slate-200 border-t-4 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 ${col.accent}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {col.label}
                  </h2>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-400 dark:border-slate-800">
                    No tasks
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {colTasks.map((task) => (
                      <li
                        key={task.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {task.title}
                          </span>
                          <span
                            className={`mt-1 h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOTS[task.priority]}`}
                            title={`${task.priority} priority`}
                          />
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {task.projectName && (
                            <span className="rounded bg-white px-1.5 py-0.5 dark:bg-slate-900">
                              {task.projectName}
                            </span>
                          )}
                          {task.dueDate && (
                            <span>{formatDisplayDate(task.dueDate)}</span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-slate-200/70 pt-2 dark:border-slate-700/70">
                          <select
                            aria-label={`Move "${task.title}" status`}
                            value={task.status}
                            onChange={(event) =>
                              void handleStatusChange(
                                task.id,
                                event.target.value as TaskStatus,
                              )
                            }
                            className="h-7 rounded-md border border-slate-200 bg-white px-1.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                          >
                            {KANBAN_COLUMNS.map((opt) => (
                              <option key={opt.status} value={opt.status}>
                                {opt.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit task "${task.title}"`}
                              onClick={() => {
                                setEditingTask(task);
                                setIsFormModalOpen(true);
                              }}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-white hover:text-slate-700 dark:hover:bg-slate-900 cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete task "${task.title}"`}
                              onClick={() => setTaskPendingDelete(task)}
                              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {viewMode === 'agenda' && (
        <div aria-label="Embedded Agenda view" className="space-y-4">
          {agendaGroups.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
              No tasks match your current filters.
            </div>
          ) : (
            agendaGroups.map(([dateKey, groupTasks]) => (
              <section
                key={dateKey}
                className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-5"
              >
                <h2 className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
                  <span>
                    {dateKey === 'NO_DUE_DATE'
                      ? 'No due date'
                      : formatDisplayDate(dateKey)}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {groupTasks.length}
                  </span>
                </h2>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {groupTasks.map((task) => (
                    <li
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleStatus(task.id)}
                          aria-label={`Toggle "${task.title}" completion`}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400 hover:text-indigo-600 cursor-pointer"
                        >
                          <CheckCircle2
                            className={`h-4 w-4 ${
                              task.status === 'COMPLETED'
                                ? 'text-emerald-600'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-sm font-medium ${
                              task.status === 'COMPLETED'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {task.projectName ?? 'Inbox'} · {task.priority}
                            {task.dueTime ? ` · ${task.dueTime.slice(0, 5)}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingTask(task);
                            setIsFormModalOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setTaskPendingDelete(task)}
                        >
                          Delete
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => {
          setIsFormModalOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? 'Edit Task' : 'Create New Task'}
        description={
          editingTask
            ? 'Update task details, priority, project, labels, or subtasks.'
            : 'Add a new task to your workspace.'
        }
      >
        <TaskForm
          key={editingTask?.id ?? 'new-task'}
          initialTask={editingTask}
          projects={projects}
          labels={labels}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setIsFormModalOpen(false);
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
