import type { TaskPriority, TaskStatus } from '../../types/api';

export interface KanbanColumnConfig {
  status: TaskStatus;
  label: string;
  description: string;
  dotClass: string;
  headerBorderClass: string;
  badgeClass: string;
}

export const KANBAN_COLUMNS: KanbanColumnConfig[] = [
  {
    status: 'BACKLOG',
    label: 'Backlog',
    description: 'Ideas and queued items',
    dotClass: 'bg-slate-400',
    headerBorderClass: 'border-t-slate-400',
    badgeClass:
      'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
  {
    status: 'TODO',
    label: 'To Do',
    description: 'Ready to start',
    dotClass: 'bg-indigo-500',
    headerBorderClass: 'border-t-indigo-500',
    badgeClass:
      'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  {
    status: 'IN_PROGRESS',
    label: 'In Progress',
    description: 'Currently active',
    dotClass: 'bg-amber-500',
    headerBorderClass: 'border-t-amber-500',
    badgeClass:
      'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  {
    status: 'REVIEW',
    label: 'Review',
    description: 'Awaiting feedback',
    dotClass: 'bg-violet-500',
    headerBorderClass: 'border-t-violet-500',
    badgeClass:
      'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  {
    status: 'COMPLETED',
    label: 'Completed',
    description: 'Done and shipped',
    dotClass: 'bg-emerald-500',
    headerBorderClass: 'border-t-emerald-500',
    badgeClass:
      'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
];

export const KANBAN_PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; badgeClass: string; dotClass: string }
> = {
  URGENT: {
    label: 'Urgent',
    badgeClass:
      'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300',
    dotClass: 'bg-rose-500',
  },
  HIGH: {
    label: 'High',
    badgeClass:
      'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300',
    dotClass: 'bg-amber-500',
  },
  MEDIUM: {
    label: 'Medium',
    badgeClass:
      'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-300',
    dotClass: 'bg-indigo-500',
  },
  LOW: {
    label: 'Low',
    badgeClass:
      'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
    dotClass: 'bg-slate-400',
  },
};
