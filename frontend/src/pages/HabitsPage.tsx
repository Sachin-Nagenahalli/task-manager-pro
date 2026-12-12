import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Flame,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Button } from '../components/common/Button';
import { StatsCard } from '../components/dashboard/StatsCard';
import { HabitCard } from '../components/habits/HabitCard';
import { HabitFormModal } from '../components/habits/HabitFormModal';
import { HabitHistoryModal } from '../components/habits/HabitHistoryModal';
import { HabitLogModal } from '../components/habits/HabitLogModal';
import { Header } from '../components/layout/Header';
import { extractApiErrorMessage } from '../services/apiClient';
import { habitService } from '../services/habitService';
import type {
  HabitFrequency,
  HabitLogRequest,
  HabitRequest,
  HabitResponse,
} from '../types/api';
import { getTodayIsoDate } from '../utils/dateUtils';

type FrequencyFilter = 'ALL' | HabitFrequency;

export function HabitsPage() {
  const [habits, setHabits] = useState<HabitResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [frequencyFilter, setFrequencyFilter] = useState<FrequencyFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitResponse | null>(null);

  const [habitPendingDelete, setHabitPendingDelete] = useState<HabitResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [loggingHabitId, setLoggingHabitId] = useState<number | null>(null);
  const [logModalHabit, setLogModalHabit] = useState<HabitResponse | null>(null);
  const [historyHabit, setHistoryHabit] = useState<HabitResponse | null>(null);

  useEffect(() => {
    let active = true;

    habitService
      .getHabits()
      .then((data) => {
        if (!active) return;
        setHabits(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractApiErrorMessage(error, 'Failed to load habits.'));
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!successMessage) return;
    const timer = window.setTimeout(() => setSuccessMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [successMessage]);

  function handleRetryLoad() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  const summary = useMemo(() => {
    const total = habits.length;
    const completedToday = habits.filter((habit) => habit.completedToday).length;
    const activeStreaks = habits.filter((habit) => habit.currentStreak > 0).length;
    const bestStreak = habits.reduce(
      (max, habit) => Math.max(max, habit.longestStreak),
      0,
    );
    const completionRate = total > 0 ? Math.round((completedToday / total) * 100) : 0;

    return {
      total,
      completedToday,
      activeStreaks,
      bestStreak,
      completionRate,
    };
  }, [habits]);

  const filteredHabits = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return habits.filter((habit) => {
      if (frequencyFilter !== 'ALL' && habit.frequency !== frequencyFilter) {
        return false;
      }
      if (
        query &&
        !habit.name.toLowerCase().includes(query) &&
        !(habit.description ?? '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [habits, frequencyFilter, searchQuery]);

  function openCreateModal() {
    setEditingHabit(null);
    setIsFormOpen(true);
  }

  function openEditModal(habit: HabitResponse) {
    setEditingHabit(habit);
    setIsFormOpen(true);
  }

  function closeFormModal() {
    setIsFormOpen(false);
    setEditingHabit(null);
  }

  async function handleSaveHabit(payload: HabitRequest, habitId?: number) {
    if (habitId) {
      const updated = await habitService.updateHabit(habitId, payload);
      setHabits((prev) => prev.map((item) => (item.id === habitId ? updated : item)));
      setSuccessMessage(`Updated habit "${updated.name}".`);
    } else {
      const created = await habitService.createHabit(payload);
      setHabits((prev) => [created, ...prev]);
      setSuccessMessage(`Created habit "${created.name}".`);
    }
  }

  async function handleConfirmDelete() {
    if (!habitPendingDelete) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      await habitService.deleteHabit(habitPendingDelete.id);
      setHabits((prev) => prev.filter((item) => item.id !== habitPendingDelete.id));
      setSuccessMessage(`Deleted habit "${habitPendingDelete.name}".`);
      setHabitPendingDelete(null);
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to delete habit.'));
    } finally {
      setIsDeleting(false);
    }
  }

  async function handleQuickLog(habit: HabitResponse) {
    setLoggingHabitId(habit.id);
    setErrorMessage(null);
    try {
      const updated = await habitService.logHabit(habit.id, {
        logDate: getTodayIsoDate(),
        completedCount: 1,
      });
      setHabits((prev) => prev.map((item) => (item.id === habit.id ? updated : item)));
      setSuccessMessage(
        `Logged "${updated.name}"! Current streak: ${updated.currentStreak} ${updated.currentStreak === 1 ? 'day' : 'days'}.`,
      );
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Failed to log habit completion.'));
    } finally {
      setLoggingHabitId(null);
    }
  }

  async function handleLogWithDetails(habitId: number, payload: HabitLogRequest) {
    const updated = await habitService.logHabit(habitId, payload);
    setHabits((prev) => prev.map((item) => (item.id === habitId ? updated : item)));
    setSuccessMessage(
      `Logged +${payload.completedCount ?? 1} for "${updated.name}".`,
    );
  }

  return (
    <div className="space-y-6">
      <Header
        title="Habits"
        subtitle="Build daily and weekly consistency, track streaks, and log progress."
        actions={
          <Button onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Habit</span>
          </Button>
        }
      />

      {/* Summary Stats */}
      <section
        aria-label="Habit summary metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatsCard
          title="Total Habits"
          value={summary.total}
          subtitle="Active daily & weekly routines"
          icon={Repeat}
          tone="indigo"
        />
        <StatsCard
          title="Completed Today"
          value={summary.completedToday}
          subtitle={`${summary.completionRate}% of habits done today`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatsCard
          title="Active Streaks"
          value={summary.activeStreaks}
          subtitle="Habits with ongoing streaks"
          icon={Flame}
          tone="amber"
        />
        <StatsCard
          title="Best Longest Streak"
          value={`${summary.bestStreak}d`}
          subtitle="Personal record across habits"
          icon={Trophy}
          tone="rose"
        />
      </section>

      {/* Feedback Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={handleRetryLoad}>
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

      {/* Filter & Search Bar */}
      {habits.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search habits"
              placeholder="Search habits..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div
            role="group"
            aria-label="Filter habits by frequency"
            className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
          >
            {(['ALL', 'DAILY', 'WEEKLY'] as const).map((option) => {
              const active = frequencyFilter === option;
              const label =
                option === 'ALL' ? 'All' : option === 'DAILY' ? 'Daily' : 'Weekly';
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFrequencyFilter(option)}
                  className={[
                    'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    active
                      ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                  ].join(' ')}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {isLoading && (
        <div
          aria-busy="true"
          aria-label="Loading habits"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !errorMessage && habits.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/70">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Repeat className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
            No habits created yet
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Start tracking positive routines by creating your first daily or weekly habit.
          </p>
          <Button className="mt-5" onClick={openCreateModal}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Create your first habit</span>
          </Button>
        </div>
      )}

      {/* Filtered Empty State */}
      {!isLoading && habits.length > 0 && filteredHabits.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900/70">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No habits match your current filter
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try clearing your search or switching frequency filters.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => {
              setFrequencyFilter('ALL');
              setSearchQuery('');
            }}
          >
            Reset filters
          </Button>
        </div>
      )}

      {/* Habits Grid */}
      {!isLoading && filteredHabits.length > 0 && (
        <section
          aria-label="Habits list"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {filteredHabits.map((habit) => (
            <HabitCard
              key={habit.id}
              habit={habit}
              isLogging={loggingHabitId === habit.id}
              onQuickLog={(target) => void handleQuickLog(target)}
              onOpenLogModal={setLogModalHabit}
              onOpenHistory={setHistoryHabit}
              onEdit={openEditModal}
              onDelete={setHabitPendingDelete}
            />
          ))}
        </section>
      )}

      {/* Create / Edit Habit Modal */}
      <HabitFormModal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        initialHabit={editingHabit}
        onSubmit={handleSaveHabit}
      />

      {/* Custom Log with Notes Modal */}
      <HabitLogModal
        isOpen={logModalHabit !== null}
        onClose={() => setLogModalHabit(null)}
        habit={logModalHabit}
        onSubmit={handleLogWithDetails}
      />

      {/* Habit History Modal */}
      <HabitHistoryModal
        isOpen={historyHabit !== null}
        onClose={() => setHistoryHabit(null)}
        habit={historyHabit}
      />

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={habitPendingDelete !== null}
        onClose={() => setHabitPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete habit?"
        message={
          habitPendingDelete
            ? `Are you sure you want to delete "${habitPendingDelete.name}" and all its completion history? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete habit"
        isLoading={isDeleting}
      />
    </div>
  );
}
