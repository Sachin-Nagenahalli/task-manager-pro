import {
  CheckCircle2,
  Edit2,
  Flame,
  History,
  MessageSquarePlus,
  Plus,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { HabitResponse } from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';
import { Button } from '../common/Button';

export interface HabitCardProps {
  habit: HabitResponse;
  isLogging?: boolean;
  onQuickLog: (habit: HabitResponse) => void;
  onOpenLogModal: (habit: HabitResponse) => void;
  onOpenHistory: (habit: HabitResponse) => void;
  onEdit: (habit: HabitResponse) => void;
  onDelete: (habit: HabitResponse) => void;
}

export function HabitCard({
  habit,
  isLogging = false,
  onQuickLog,
  onOpenLogModal,
  onOpenHistory,
  onEdit,
  onDelete,
}: HabitCardProps) {
  const todayIso = getTodayIsoDate();
  const loggedTodayCount = habit.recentLogs
    .filter((log) => log.logDate === todayIso)
    .reduce((sum, log) => sum + log.completedCount, 0);

  const effectiveTodayCount =
    loggedTodayCount > 0 ? loggedTodayCount : habit.completedToday ? habit.targetCount : 0;
  const progressPercent = Math.min(
    100,
    Math.round((effectiveTodayCount / Math.max(1, habit.targetCount)) * 100),
  );

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full ring-2 ring-slate-100 dark:ring-slate-800"
              style={{ backgroundColor: habit.color || '#6366f1' }}
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold text-slate-900 dark:text-white">
                  {habit.name}
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-slate-600 uppercase dark:bg-slate-800 dark:text-slate-300">
                  {habit.frequency === 'DAILY' ? 'Daily' : 'Weekly'}
                </span>
                {habit.completedToday && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    <span>Done today</span>
                  </span>
                )}
              </div>
              {habit.description && (
                <p className="mt-1 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                  {habit.description}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEdit(habit)}
              aria-label={`Edit ${habit.name}`}
              title="Edit habit"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              <Edit2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(habit)}
              aria-label={`Delete ${habit.name}`}
              title="Delete habit"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Daily Progress Bar */}
        <div className="mt-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Today&apos;s progress
            </span>
            <span className="font-semibold text-slate-900 tabular-nums dark:text-slate-100">
              {effectiveTodayCount} / {habit.targetCount}
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${habit.name} completion progress`}
            className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: habit.color || '#6366f1',
              }}
            />
          </div>
        </div>

        {/* Streak Indicators */}
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 font-medium text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
            <Flame className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {habit.currentStreak} {habit.currentStreak === 1 ? 'day' : 'days'} streak
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-medium text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
            <Trophy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">Best: {habit.longestStreak}d</span>
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={habit.completedToday ? 'secondary' : 'primary'}
            disabled={isLogging}
            onClick={() => onQuickLog(habit)}
            aria-label={`Log today for ${habit.name}`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isLogging ? 'Logging...' : habit.completedToday ? '+1 Log' : 'Log Today'}</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={isLogging}
            onClick={() => onOpenLogModal(habit)}
            aria-label={`Log with notes for ${habit.name}`}
          >
            <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Note</span>
          </Button>
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={() => onOpenHistory(habit)}
          aria-label={`View history for ${habit.name}`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          <span>History</span>
        </Button>
      </div>
    </article>
  );
}
