import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Plus } from 'lucide-react';
import type { TaskResponse } from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';
import {
  PRIORITY_STYLES,
  STATUS_LABELS,
  WEEKDAY_LABELS,
  formatDueTime,
  getMonthGridDates,
  getWeekDates,
  isCalendarTaskOverdue,
  type CalendarDayCell,
} from './calendarUtils';

export type CalendarViewMode = 'month' | 'week';

export interface CalendarGridProps {
  viewMode: CalendarViewMode;
  anchorDate: Date;
  tasks: TaskResponse[];
  isLoading: boolean;
  onSelectDay: (isoDate: string) => void;
  onSelectTask: (task: TaskResponse) => void;
}

const MAX_MONTH_VISIBLE_TASKS = 4;

export function CalendarGrid({
  viewMode,
  anchorDate,
  tasks,
  isLoading,
  onSelectDay,
  onSelectTask,
}: CalendarGridProps) {
  const [expandedDays, setExpandedDays] = useState<Record<string, boolean>>({});
  const todayIso = getTodayIsoDate();

  const days = useMemo<CalendarDayCell[]>(() => {
    return viewMode === 'month'
      ? getMonthGridDates(anchorDate)
      : getWeekDates(anchorDate);
  }, [viewMode, anchorDate]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskResponse[]>();
    for (const task of tasks) {
      if (!task.dueDate) continue;
      const list = map.get(task.dueDate);
      if (list) {
        list.push(task);
      } else {
        map.set(task.dueDate, [task]);
      }
    }

    for (const [, list] of map) {
      list.sort((a, b) => {
        if (a.status === 'COMPLETED' && b.status !== 'COMPLETED') return 1;
        if (a.status !== 'COMPLETED' && b.status === 'COMPLETED') return -1;
        const timeA = a.dueTime ?? '99:99:99';
        const timeB = b.dueTime ?? '99:99:99';
        if (timeA !== timeB) return timeA.localeCompare(timeB);
        return a.position - b.position;
      });
    }

    return map;
  }, [tasks]);

  function toggleDayExpanded(iso: string) {
    setExpandedDays((prev) => ({
      ...prev,
      [iso]: !prev[iso],
    }));
  }

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label="Loading calendar tasks"
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="mb-3 grid grid-cols-7 gap-2">
          {WEEKDAY_LABELS.map((day) => (
            <div
              key={day}
              className="py-2 text-center text-xs font-semibold tracking-wider text-slate-400 uppercase"
            >
              {day}
            </div>
          ))}
        </div>
        <div
          className={
            viewMode === 'month'
              ? 'grid grid-cols-7 gap-2'
              : 'grid grid-cols-1 gap-3 md:grid-cols-7'
          }
        >
          {days.map((day) => (
            <div
              key={day.iso}
              className={[
                'animate-pulse rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 dark:border-slate-800 dark:bg-slate-800/40',
                viewMode === 'month' ? 'min-h-28' : 'min-h-64',
              ].join(' ')}
            >
              <div className="h-4 w-6 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="mt-3 space-y-2">
                <div className="h-5 w-full rounded bg-slate-200/80 dark:bg-slate-700/80" />
                <div className="h-5 w-3/4 rounded bg-slate-200/60 dark:bg-slate-700/60" />
              </div>
            </div>
          ))}
        </div>
        <span className="sr-only">Loading calendar tasks...</span>
      </div>
    );
  }

  if (viewMode === 'week') {
    return (
      <section
        aria-label="Weekly calendar"
        data-testid="calendar-week-grid"
        className="grid grid-cols-1 gap-3 md:grid-cols-7"
      >
        {days.map((day) => {
          const dayTasks = tasksByDate.get(day.iso) ?? [];
          const weekdayLabel = new Intl.DateTimeFormat('en-US', {
            weekday: 'short',
          }).format(day.date);

          return (
            <div
              key={day.iso}
              data-testid={`calendar-day-${day.iso}`}
              data-date={day.iso}
              onClick={() => onSelectDay(day.iso)}
              className={[
                'group flex min-h-64 cursor-pointer flex-col rounded-2xl border p-3 transition-colors',
                day.isToday
                  ? 'border-indigo-300 bg-indigo-50/40 dark:border-indigo-700 dark:bg-indigo-950/25'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700',
              ].join(' ')}
            >
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {weekdayLabel}
                  </span>
                  <span
                    className={[
                      'inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold',
                      day.isToday
                        ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                        : 'text-slate-900 dark:text-slate-100',
                    ].join(' ')}
                  >
                    {day.dayNumber}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onSelectDay(day.iso);
                  }}
                  aria-label={`Add task on ${day.iso}`}
                  className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:text-slate-400 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              {dayTasks.length === 0 ? (
                <p className="my-auto text-center text-xs text-slate-400 dark:text-slate-500">
                  No tasks due
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {dayTasks.map((task) => {
                    const overdue = isCalendarTaskOverdue(task, todayIso);
                    const completed = task.status === 'COMPLETED';
                    const priorityStyle = PRIORITY_STYLES[task.priority];
                    const dueTimeFormatted = formatDueTime(task.dueTime);

                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectTask(task);
                        }}
                        className={[
                          'flex w-full flex-col gap-1.5 rounded-xl border p-2.5 text-left transition-all hover:shadow-xs focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer',
                          overdue
                            ? 'border-rose-300 bg-rose-50/70 dark:border-rose-800 dark:bg-rose-950/40'
                            : priorityStyle.chip,
                          completed ? 'opacity-70' : '',
                        ].join(' ')}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <span
                            className={[
                              'line-clamp-2 text-xs font-semibold leading-snug',
                              completed ? 'line-through' : '',
                            ].join(' ')}
                          >
                            {task.title}
                          </span>
                          {completed ? (
                            <CheckCircle2
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-label="Completed"
                            />
                          ) : overdue ? (
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600 dark:text-rose-400"
                              aria-label="Overdue"
                            />
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span
                            className={`rounded-full px-1.5 py-0.5 font-medium ${priorityStyle.badge}`}
                          >
                            {priorityStyle.label}
                          </span>
                          <span className="rounded-full bg-white/70 px-1.5 py-0.5 font-medium text-slate-600 dark:bg-slate-900/60 dark:text-slate-300">
                            {STATUS_LABELS[task.status]}
                          </span>
                          {dueTimeFormatted && (
                            <span className="inline-flex items-center gap-0.5 text-slate-600 dark:text-slate-300">
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              {dueTimeFormatted}
                            </span>
                          )}
                        </div>

                        {task.projectName && (
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{ backgroundColor: task.projectColor ?? '#6366f1' }}
                            />
                            <span className="truncate">{task.projectName}</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section
      aria-label="Monthly calendar"
      data-testid="calendar-month-grid"
      className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="min-w-[700px]">
        {/* Weekday header */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-800/50">
          {WEEKDAY_LABELS.map((day) => (
            <div
              key={day}
              className="px-3 py-2.5 text-center text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {days.map((day) => {
            const dayTasks = tasksByDate.get(day.iso) ?? [];
            const isExpanded = Boolean(expandedDays[day.iso]);
            const visibleTasks = isExpanded
              ? dayTasks
              : dayTasks.slice(0, MAX_MONTH_VISIBLE_TASKS);
            const hiddenCount = dayTasks.length - visibleTasks.length;

            return (
              <div
                key={day.iso}
                data-testid={`calendar-day-${day.iso}`}
                data-date={day.iso}
                onClick={() => onSelectDay(day.iso)}
                className={[
                  'group flex min-h-32 cursor-pointer flex-col p-2 transition-colors',
                  day.isToday
                    ? 'bg-indigo-50/45 dark:bg-indigo-950/25'
                    : day.isCurrentMonth
                      ? 'bg-white hover:bg-slate-50/80 dark:bg-slate-900 dark:hover:bg-slate-800/40'
                      : 'bg-slate-50/60 text-slate-400 hover:bg-slate-100/70 dark:bg-slate-950/40 dark:text-slate-500 dark:hover:bg-slate-900/60',
                ].join(' ')}
              >
                <div className="mb-1.5 flex items-center justify-between">
                  <span
                    className={[
                      'inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
                      day.isToday
                        ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                        : day.isCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-500',
                    ].join(' ')}
                  >
                    {day.dayNumber}
                  </span>

                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectDay(day.iso);
                    }}
                    aria-label={`Add task on ${day.iso}`}
                    title={`Add task on ${day.iso}`}
                    className="inline-flex h-6 items-center gap-0.5 rounded-md px-1.5 text-[11px] font-medium text-slate-400 opacity-90 transition-all hover:bg-indigo-100 hover:text-indigo-700 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-indigo-600 group-hover:opacity-100 dark:text-slate-400 dark:hover:bg-indigo-950/70 dark:hover:text-indigo-300 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Add</span>
                  </button>
                </div>

                <div className="flex flex-1 flex-col gap-1">
                  {visibleTasks.map((task) => {
                    const overdue = isCalendarTaskOverdue(task, todayIso);
                    const completed = task.status === 'COMPLETED';
                    const priorityStyle = PRIORITY_STYLES[task.priority];
                    const timeStr = formatDueTime(task.dueTime);

                    return (
                      <button
                        key={task.id}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectTask(task);
                        }}
                        title={`${task.title}${overdue ? ' (Overdue)' : ''} — ${priorityStyle.label}`}
                        className={[
                          'flex w-full items-center gap-1.5 rounded-lg border px-2 py-1 text-left text-xs transition-all hover:shadow-2xs focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer',
                          overdue
                            ? 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200'
                            : priorityStyle.chip,
                          completed ? 'opacity-65' : '',
                        ].join(' ')}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              task.projectColor ??
                              (overdue ? '#e11d48' : undefined),
                          }}
                        />
                        {!task.projectColor && !overdue && (
                          <span
                            className={`-ml-3.5 h-2 w-2 shrink-0 rounded-full ${priorityStyle.dot}`}
                          />
                        )}
                        <span
                          className={[
                            'min-w-0 flex-1 truncate font-medium',
                            completed ? 'line-through' : '',
                          ].join(' ')}
                        >
                          {timeStr ? `${timeStr} ` : ''}
                          {task.title}
                        </span>
                        {overdue && (
                          <AlertTriangle
                            className="h-3 w-3 shrink-0 text-rose-600 dark:text-rose-400"
                            aria-label="Overdue"
                          />
                        )}
                        {completed && (
                          <CheckCircle2
                            className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400"
                            aria-label="Completed"
                          />
                        )}
                      </button>
                    );
                  })}

                  {hiddenCount > 0 && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleDayExpanded(day.iso);
                      }}
                      className="mt-0.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50 cursor-pointer"
                    >
                      +{hiddenCount} more
                    </button>
                  )}
                  {isExpanded && dayTasks.length > MAX_MONTH_VISIBLE_TASKS && (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleDayExpanded(day.iso);
                      }}
                      className="mt-0.5 rounded-md px-1.5 py-0.5 text-left text-[11px] font-medium text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Show less
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
