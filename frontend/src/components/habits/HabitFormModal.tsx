import { useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { extractApiErrorMessage } from '../../services/apiClient';
import type { HabitFrequency, HabitRequest, HabitResponse } from '../../types/api';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Modal } from '../common/Modal';

export interface HabitFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHabit?: HabitResponse | null;
  onSubmit: (payload: HabitRequest, habitId?: number) => Promise<void>;
}

const HABIT_COLORS = [
  '#6366f1',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#06b6d4',
  '#8b5cf6',
  '#14b8a6',
] as const;

const FREQUENCY_OPTIONS: { value: HabitFrequency; label: string }[] = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
];

interface HabitFormBodyProps {
  initialHabit?: HabitResponse | null;
  onClose: () => void;
  onSubmit: (payload: HabitRequest, habitId?: number) => Promise<void>;
}

function HabitFormBody({ initialHabit, onClose, onSubmit }: HabitFormBodyProps) {
  const descriptionId = useId();
  const colorInputId = useId();

  const [name, setName] = useState(initialHabit?.name ?? '');
  const [description, setDescription] = useState(initialHabit?.description ?? '');
  const [frequency, setFrequency] = useState<HabitFrequency>(
    initialHabit?.frequency ?? 'DAILY',
  );
  const [targetCount, setTargetCount] = useState(
    String(initialHabit?.targetCount ?? 1),
  );
  const [color, setColor] = useState(initialHabit?.color ?? HABIT_COLORS[0]);

  const [nameError, setNameError] = useState<string | undefined>();
  const [targetError, setTargetError] = useState<string | undefined>();
  const [colorError, setColorError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function validateName(value: string): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
      return 'Habit name is required.';
    }
    if (trimmed.length < 2) {
      return 'Habit name must be at least 2 characters.';
    }
    if (trimmed.length > 100) {
      return 'Habit name must be 100 characters or fewer.';
    }
    return undefined;
  }

  function validateTargetCount(value: string): string | undefined {
    const parsed = Number(value);
    if (!value.trim() || !Number.isInteger(parsed) || parsed < 1) {
      return 'Target count must be a whole number of at least 1.';
    }
    if (parsed > 100) {
      return 'Target count cannot exceed 100.';
    }
    return undefined;
  }

  function validateColor(value: string): string | undefined {
    if (!/^#[0-9a-fA-F]{6}$/.test(value.trim())) {
      return 'Please provide a valid hex color (e.g. #6366f1).';
    }
    return undefined;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextNameError = validateName(name);
    const nextTargetError = validateTargetCount(targetCount);
    const nextColorError = validateColor(color);

    setNameError(nextNameError);
    setTargetError(nextTargetError);
    setColorError(nextColorError);
    setSubmitError(null);

    if (nextNameError || nextTargetError || nextColorError) {
      return;
    }

    const trimmedDescription = description.trim();
    const payload: HabitRequest = {
      name: name.trim(),
      description: trimmedDescription || undefined,
      frequency,
      targetCount: Number(targetCount),
      color: color.trim(),
    };

    setIsSubmitting(true);
    try {
      await onSubmit(payload, initialHabit?.id);
      onClose();
    } catch (error) {
      setSubmitError(extractApiErrorMessage(error, 'Unable to save habit.'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
      {submitError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{submitError}</span>
        </div>
      )}

      <Input
        label="Habit name"
        name="habitName"
        required
        autoFocus
        maxLength={100}
        placeholder="e.g. Morning Meditation"
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          if (nameError) setNameError(undefined);
        }}
        onBlur={() => setNameError(validateName(name))}
        error={nameError}
      />

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={descriptionId}
          className="text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Description
        </label>
        <textarea
          id={descriptionId}
          name="habitDescription"
          rows={3}
          maxLength={500}
          placeholder="Optional details or motivation for staying consistent..."
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className="w-full resize-y rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Frequency
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {FREQUENCY_OPTIONS.map((option) => {
              const isSelected = frequency === option.value;
              return (
                <label
                  key={option.value}
                  className={[
                    'flex min-h-11 cursor-pointer flex-col items-center justify-center rounded-xl border px-3 py-2 text-center transition-all',
                    isSelected
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/50 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="frequency"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => setFrequency(option.value)}
                    className="sr-only"
                  />
                  <span className="text-sm font-semibold">{option.label}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <Input
          label="Target count"
          name="targetCount"
          type="number"
          min={1}
          max={100}
          step={1}
          required
          hint={frequency === 'DAILY' ? 'Times per day' : 'Times per week'}
          value={targetCount}
          onChange={(event) => {
            setTargetCount(event.target.value);
            if (targetError) setTargetError(undefined);
          }}
          onBlur={() => setTargetError(validateTargetCount(targetCount))}
          error={targetError}
        />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Color
          </span>
          <label
            htmlFor={colorInputId}
            className="flex cursor-pointer items-center gap-2 text-xs text-slate-500 dark:text-slate-400"
          >
            <span>Custom:</span>
            <input
              id={colorInputId}
              type="color"
              aria-label="Custom habit color"
              value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#6366f1'}
              onChange={(event) => {
                setColor(event.target.value);
                if (colorError) setColorError(undefined);
              }}
              className="h-6 w-8 cursor-pointer rounded border border-slate-300 bg-transparent p-0.5 dark:border-slate-700"
            />
            <span className="font-mono uppercase">{color}</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2.5" role="group" aria-label="Habit color presets">
          {HABIT_COLORS.map((swatch) => {
            const selected = color.toLowerCase() === swatch.toLowerCase();
            return (
              <button
                key={swatch}
                type="button"
                aria-label={`Select color ${swatch}`}
                aria-pressed={selected}
                onClick={() => {
                  setColor(swatch);
                  if (colorError) setColorError(undefined);
                }}
                style={{ backgroundColor: swatch }}
                className={[
                  'h-8 w-8 rounded-full transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600',
                  selected
                    ? 'scale-110 ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900'
                    : 'hover:scale-105 opacity-85 hover:opacity-100',
                ].join(' ')}
              />
            );
          })}
        </div>

        {colorError && (
          <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {colorError}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
        <Button type="button" variant="secondary" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting
            ? 'Saving...'
            : initialHabit
              ? 'Save changes'
              : 'Create habit'}
        </Button>
      </div>
    </form>
  );
}

export function HabitFormModal({
  isOpen,
  onClose,
  initialHabit,
  onSubmit,
}: HabitFormModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialHabit ? 'Edit Habit' : 'Create New Habit'}
      description={
        initialHabit
          ? 'Update your habit goal, cadence, or accent color.'
          : 'Build consistency by defining a daily or weekly habit target.'
      }
      size="md"
    >
      {isOpen && (
        <HabitFormBody
          key={initialHabit ? `habit-${initialHabit.id}` : 'habit-new'}
          initialHabit={initialHabit}
          onClose={onClose}
          onSubmit={onSubmit}
        />
      )}
    </Modal>
  );
}
