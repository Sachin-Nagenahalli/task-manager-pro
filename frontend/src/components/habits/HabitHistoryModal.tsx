import { useEffect, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Flame, RefreshCw, Trophy } from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import { habitService } from '../../services/habitService';
import type { HabitLogResponse, HabitResponse } from '../../types/api';
import { formatDisplayDate } from '../../utils/dateUtils';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';

export interface HabitHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  habit: HabitResponse | null;
}

interface HabitHistoryBodyProps {
  habit: HabitResponse;
  onClose: () => void;
}

function HabitHistoryBody({ habit, onClose }: HabitHistoryBodyProps) {
  const [logs, setLogs] = useState<HabitLogResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    habitService
      .getHabitLogs(habit.id)
      .then((data) => {
        if (!active) return;
        const sorted = [...data].sort((a, b) => b.logDate.localeCompare(a.logDate));
        setLogs(sorted);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(extractApiErrorMessage(error, 'Failed to load habit history.'));
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [habit.id, reloadKey]);

  function handleRetry() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Current streak</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums dark:text-white">
              {habit.currentStreak} {habit.currentStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <Trophy className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Longest streak</p>
            <p className="text-sm font-bold text-slate-900 tabular-nums dark:text-white">
              {habit.longestStreak} {habit.longestStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-2.5" aria-busy="true" aria-label="Loading habit logs">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      )}

      {!isLoading && errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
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

      {!isLoading && !errorMessage && logs.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 px-6 py-8 text-center dark:border-slate-700">
          <Calendar className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            No logs recorded yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Log your first completion to start building your history.
          </p>
        </div>
      )}

      {!isLoading && !errorMessage && logs.length > 0 && (
        <ul className="max-h-80 space-y-2.5 overflow-y-auto pr-1" aria-label="Habit completion logs">
          {logs.map((log) => (
            <li
              key={log.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {formatDisplayDate(log.logDate)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {log.notes ? log.notes : 'No notes recorded'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 tabular-nums dark:bg-emerald-950/60 dark:text-emerald-300">
                +{log.completedCount}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex justify-end border-t border-slate-100 pt-3 dark:border-slate-800">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </div>
  );
}

export function HabitHistoryModal({
  isOpen,
  onClose,
  habit,
}: HabitHistoryModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={habit ? `${habit.name} — History` : 'Habit History'}
      description={
        habit
          ? `${habit.frequency === 'DAILY' ? 'Daily' : 'Weekly'} target: ${habit.targetCount}`
          : undefined
      }
      size="md"
    >
      {isOpen && habit && (
        <HabitHistoryBody key={`history-${habit.id}`} habit={habit} onClose={onClose} />
      )}
    </Modal>
  );
}
