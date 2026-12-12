/**
 * Returns today's local calendar date in YYYY-MM-DD format.
 */
export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns a local YYYY-MM-DD date offset by a number of days from today.
 */
export function getRelativeIsoDate(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether a pending task's due date (YYYY-MM-DD) is strictly before today.
 */
export function isDateOverdue(dueDate: string, status: 'pending' | 'completed'): boolean {
  if (status === 'completed' || !dueDate) {
    return false;
  }
  return dueDate < getTodayIsoDate();
}

/**
 * Formats a YYYY-MM-DD date string or ISO timestamp into a readable short date.
 */
export function formatDisplayDate(dateValue: string): string {
  if (!dateValue) {
    return 'No due date';
  }

  // Parse YYYY-MM-DD as local calendar date to avoid UTC timezone shifts
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue);
  const parsed = dateOnlyMatch
    ? new Date(
        Number(dateOnlyMatch[1]),
        Number(dateOnlyMatch[2]) - 1,
        Number(dateOnlyMatch[3]),
      )
    : new Date(dateValue);

  if (Number.isNaN(parsed.getTime())) {
    return 'Invalid date';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsed);
}
