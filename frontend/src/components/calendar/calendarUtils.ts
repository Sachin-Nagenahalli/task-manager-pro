import type { TaskPriority, TaskResponse, TaskStatus } from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';

export interface CalendarDayCell {
  date: Date;
  iso: string;
  dayNumber: number;
  isCurrentMonth: boolean;
  isToday: boolean;
}

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; chip: string; badge: string; dot: string }
> = {
  URGENT: {
    label: 'Urgent',
    chip: 'border-rose-300 bg-rose-50/90 text-rose-900 dark:border-rose-800/80 dark:bg-rose-950/50 dark:text-rose-200',
    badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
  HIGH: {
    label: 'High',
    chip: 'border-amber-300 bg-amber-50/90 text-amber-900 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-200',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  MEDIUM: {
    label: 'Medium',
    chip: 'border-indigo-200 bg-indigo-50/80 text-indigo-900 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-200',
    badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
  LOW: {
    label: 'Low',
    chip: 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200',
    badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
    dot: 'bg-slate-400',
  },
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  BACKLOG: 'Backlog',
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  COMPLETED: 'Completed',
};

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) {
    return new Date(iso);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function addMonths(date: Date, months: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + months, 1);
}

export function getMonthGridDates(anchorDate: Date): CalendarDayCell[] {
  const todayIso = getTodayIsoDate();
  const year = anchorDate.getFullYear();
  const month = anchorDate.getMonth();

  const firstOfMonth = new Date(year, month, 1);
  const lastOfMonth = new Date(year, month + 1, 0);

  const gridStart = addDays(firstOfMonth, -firstOfMonth.getDay());
  const gridEnd = addDays(lastOfMonth, 6 - lastOfMonth.getDay());

  const cells: CalendarDayCell[] = [];
  let cursor = gridStart;

  while (cursor <= gridEnd) {
    const iso = toIsoDate(cursor);
    cells.push({
      date: cursor,
      iso,
      dayNumber: cursor.getDate(),
      isCurrentMonth: cursor.getMonth() === month,
      isToday: iso === todayIso,
    });
    cursor = addDays(cursor, 1);
  }

  return cells;
}

export function getWeekDates(anchorDate: Date): CalendarDayCell[] {
  const todayIso = getTodayIsoDate();
  const weekStart = addDays(anchorDate, -anchorDate.getDay());
  const cells: CalendarDayCell[] = [];

  for (let i = 0; i < 7; i += 1) {
    const date = addDays(weekStart, i);
    const iso = toIsoDate(date);
    cells.push({
      date,
      iso,
      dayNumber: date.getDate(),
      isCurrentMonth: date.getMonth() === anchorDate.getMonth(),
      isToday: iso === todayIso,
    });
  }

  return cells;
}

export function formatMonthHeading(anchorDate: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(anchorDate);
}

export function formatWeekHeading(weekCells: CalendarDayCell[]): string {
  if (weekCells.length === 0) return '';
  const start = weekCells[0].date;
  const end = weekCells[weekCells.length - 1].date;

  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();

  const startFormatted = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(start);

  const endFormatted = new Intl.DateTimeFormat('en-US', {
    ...(sameMonth ? {} : { month: 'short' }),
    day: 'numeric',
    year: 'numeric',
  }).format(end);

  return `${startFormatted} – ${endFormatted}`;
}

export function isCalendarTaskOverdue(task: TaskResponse, todayIso: string): boolean {
  if (task.status === 'COMPLETED') {
    return false;
  }
  if (task.overdue) {
    return true;
  }
  return Boolean(task.dueDate && task.dueDate < todayIso);
}

export function formatDueTime(dueTime: string | null): string | null {
  if (!dueTime) return null;
  const match = /^(\d{2}):(\d{2})/.exec(dueTime);
  if (!match) return dueTime;
  return `${match[1]}:${match[2]}`;
}
