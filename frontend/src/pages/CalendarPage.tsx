import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { CalendarGrid, type CalendarViewMode } from '../components/calendar/CalendarGrid';
import { CalendarTaskModal } from '../components/calendar/CalendarTaskModal';
import {
  addDays,
  addMonths,
  formatMonthHeading,
  formatWeekHeading,
  getMonthGridDates,
  getWeekDates,
  isCalendarTaskOverdue,
} from '../components/calendar/calendarUtils';
import { Button } from '../components/common/Button';
import { Header } from '../components/layout/Header';
import { extractApiErrorMessage } from '../services/apiClient';
import { labelService } from '../services/labelService';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import type {
  LabelResponse,
  ProjectResponse,
  TaskRequest,
  TaskResponse,
} from '../types/api';
import { getTodayIsoDate } from '../utils/dateUtils';

export function CalendarPage() {
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [labels, setLabels] = useState<LabelResponse[]>([]);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskResponse | null>(null);
  const [selectedDueDate, setSelectedDueDate] = useState<string>(() => getTodayIsoDate());

  const visibleRange = useMemo(() => {
    const cells =
      viewMode === 'month'
        ? getMonthGridDates(anchorDate)
        : getWeekDates(anchorDate);
    const startDate = cells[0]?.iso ?? getTodayIsoDate();
    const endDate = cells[cells.length - 1]?.iso ?? getTodayIsoDate();
    const heading =
      viewMode === 'month'
        ? formatMonthHeading(anchorDate)
        : formatWeekHeading(cells);

    return { startDate, endDate, heading };
  }, [viewMode, anchorDate]);

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const response = await taskService.getTasks({
        startDate: visibleRange.startDate,
        endDate: visibleRange.endDate,
        size: 200,
      });
      setTasks(response.content);
    } catch (error) {
      setErrorMessage(
        extractApiErrorMessage(error, 'Failed to load calendar tasks.'),
      );
    } finally {
      setIsLoading(false);
    }
  }, [visibleRange.startDate, visibleRange.endDate]);

  useEffect(() => {
    let cancelled = false;
    taskService
      .getTasks({
        startDate: visibleRange.startDate,
        endDate: visibleRange.endDate,
        size: 200,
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
          extractApiErrorMessage(error, 'Failed to load calendar tasks.'),
        );
        setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [visibleRange.startDate, visibleRange.endDate, reloadVersion]);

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

  const stats = useMemo(() => {
    const todayIso = getTodayIsoDate();
    const total = tasks.length;
    const completed = tasks.filter((t) => t.status === 'COMPLETED').length;
    const overdue = tasks.filter((t) => isCalendarTaskOverdue(t, todayIso)).length;
    return { total, completed, overdue };
  }, [tasks]);

  function handlePrevious() {
    setIsLoading(true);
    setErrorMessage(null);
    setAnchorDate((prev) =>
      viewMode === 'month' ? addMonths(prev, -1) : addDays(prev, -7),
    );
  }

  function handleNext() {
    setIsLoading(true);
    setErrorMessage(null);
    setAnchorDate((prev) =>
      viewMode === 'month' ? addMonths(prev, 1) : addDays(prev, 7),
    );
  }

  function handleToday() {
    setIsLoading(true);
    setErrorMessage(null);
    setAnchorDate(new Date());
  }

  function handleViewModeChange(nextMode: CalendarViewMode) {
    if (nextMode === viewMode) return;
    setIsLoading(true);
    setErrorMessage(null);
    setViewMode(nextMode);
  }

  function handleRetry() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadVersion((v) => v + 1);
  }

  function openCreateModal(dueDate: string) {
    setSelectedTask(null);
    setSelectedDueDate(dueDate);
    setIsModalOpen(true);
  }

  function openTaskModal(task: TaskResponse) {
    setSelectedTask(task);
    setSelectedDueDate(task.dueDate ?? getTodayIsoDate());
    setIsModalOpen(true);
  }

  function closeModal() {
    setIsModalOpen(false);
    setSelectedTask(null);
  }

  async function handleSaveTask(payload: TaskRequest, taskId?: number) {
    if (taskId) {
      await taskService.updateTask(taskId, payload);
      setSuccessMessage(`Updated "${payload.title}".`);
    } else {
      await taskService.createTask(payload);
      setSuccessMessage(`Scheduled "${payload.title}".`);
    }
    await loadTasks();
  }

  async function handleToggleCompletion(task: TaskResponse) {
    const updated = await taskService.toggleTask(task.id);
    setSuccessMessage(
      updated.status === 'COMPLETED'
        ? `Completed "${updated.title}".`
        : `Reopened "${updated.title}".`,
    );
    await loadTasks();
  }

  async function handleDeleteTask(task: TaskResponse) {
    await taskService.deleteTask(task.id);
    setSuccessMessage(`Deleted "${task.title}".`);
    await loadTasks();
  }

  return (
    <div className="space-y-6">
      <Header
        title="Calendar"
        subtitle="Visualize due dates across monthly and weekly schedules."
        actions={
          <Button onClick={() => openCreateModal(getTodayIsoDate())}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Task</span>
          </Button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={handlePrevious}
              aria-label={viewMode === 'month' ? 'Previous month' : 'Previous week'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-white hover:text-indigo-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-indigo-300 cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label={viewMode === 'month' ? 'Next month' : 'Next week'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <h2 className="ml-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            {visibleRange.heading}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {stats.total}
              </strong>{' '}
              scheduled
            </span>
            <span>
              <strong className="font-semibold text-emerald-600 dark:text-emerald-400">
                {stats.completed}
              </strong>{' '}
              done
            </span>
            {stats.overdue > 0 && (
              <span>
                <strong className="font-semibold text-rose-600 dark:text-rose-400">
                  {stats.overdue}
                </strong>{' '}
                overdue
              </span>
            )}
          </div>

          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'month'}
              onClick={() => handleViewModeChange('month')}
              className={[
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                viewMode === 'month'
                  ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              Month
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'week'}
              onClick={() => handleViewModeChange('week')}
              className={[
                'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                viewMode === 'week'
                  ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
              ].join(' ')}
            >
              Week
            </button>
          </div>
        </div>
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
          <Button variant="secondary" size="sm" onClick={handleRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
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

      {/* Empty range banner */}
      {!isLoading && !errorMessage && tasks.length === 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-4 dark:border-slate-700 dark:bg-slate-900/70 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <CalendarIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                No tasks scheduled for this {viewMode}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any day cell on the calendar or schedule a task now.
              </p>
            </div>
          </div>
          <Button size="sm" onClick={() => openCreateModal(visibleRange.startDate)}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Schedule task</span>
          </Button>
        </div>
      )}

      <CalendarGrid
        viewMode={viewMode}
        anchorDate={anchorDate}
        tasks={tasks}
        isLoading={isLoading}
        onSelectDay={openCreateModal}
        onSelectTask={openTaskModal}
      />

      <CalendarTaskModal
        key={selectedTask ? `edit-${selectedTask.id}` : `new-${selectedDueDate}`}
        isOpen={isModalOpen}
        onClose={closeModal}
        task={selectedTask}
        defaultDueDate={selectedDueDate}
        projects={projects}
        labels={labels}
        onSave={handleSaveTask}
        onToggleCompletion={handleToggleCompletion}
        onDelete={handleDeleteTask}
      />
    </div>
  );
}
