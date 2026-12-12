import { useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import type { HabitLogRequest, HabitResponse } from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';

export interface HabitLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  habit: HabitResponse | null;
  onSubmit: (habitId: number, payload: HabitLogRequest) => Promise<void>;
}

interface HabitLogBodyProps {
  habit: HabitResponse;
  onClose: () => void;
  onSubmit: (habitId: number, payload: HabitLogRequest) => Promise<void>;
}

function HabitLogBody({ habit, onClose, onSubmit }: HabitLogBodyProps) {
  const notesId = useId();
  const [logDate, setLogDate] = useState(getTodayIsoDate);
  const [completedCount, setCompletedCount] = useState('1');
  const [notes, setNotes] = useState('');
  const [countError, setCountError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateCount(value: string): string | undefined {
    const parsed = Number(value);
    if (!value.trim() || !Number.isInteger(parsed) || parsed < 1) {
      return 'Completed count must be at least 1.';
    }
    if (parsed > 100) {
      return 'Completed count cannot exceed 100.';
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextCountError = validateCount(completedCount);
    setCountError(nextCountError);
    setSubmitError(null);
    if (nextCountError) return;

    setIsSubmitting(true);
    try {
      const trimmedNotes = notes.trim();
      await onSubmit(habit.id, {
        logDate: logDate || getTodayIsoDate(),
        completedCount: Number(completedCount),
        notes: trimmedNotes || undefined,
      });
      onClose();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Failed to log habit completion.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
      {submitError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Input
          label="Completed count"
          name="completedCount"
          type="number"
          min={1}
          max={100}
          step={1}
          required
          value={completedCount}
          onChange={(event) => {
            setCompletedCount(event.target.value);
            if (countError) setCountError(undefined);
          }}
          onBlur={() => setCountError(validateCount(completedCount))}
          error={countError}
        />

        <Input
          label="Date"
          name="logDate"
          type="date"
          required
          value={logDate}
          onChange={(event) => setLogDate(event.target.value)}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={notesId}
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Notes (optional)
        </label>
        <textarea
          id={notesId}
          name="logNotes"
          rows={3}
          maxLength={300}
          placeholder="Add context, milestones, or quick notes..."
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Logging...' : 'Save log'}
        </Button>
      </div>
    </form>
  );
}

export function HabitLogModal({
  isOpen,
  onClose,
  habit,
  onSubmit,
}: HabitLogModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={habit ? `Log "${habit.name}"` : 'Log Habit'}
      description="Record completion count, date, and optional reflection notes."
      size="sm"
    >
      {isOpen && habit && (
        <HabitLogBody
          key={`log-${habit.id}`}
          habit={habit}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </Modal>
  );
}
