// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HabitsPage } from '../../pages/HabitsPage';
import { habitService } from '../../services/habitService';
import type { HabitLogResponse, HabitResponse } from '../../types/api';
import { getTodayIsoDate } from '../../utils/dateUtils';

vi.mock('../../services/habitService', () => ({
  habitService: {
    getHabits: vi.fn(),
    createHabit: vi.fn(),
    updateHabit: vi.fn(),
    deleteHabit: vi.fn(),
    logHabit: vi.fn(),
    getHabitLogs: vi.fn(),
  },
}));

const mockedHabitService = vi.mocked(habitService);

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
});

afterEach(() => {
  cleanup();
});

function buildHabit(overrides: Partial<HabitResponse> = {}): HabitResponse {
  return {
    id: 1,
    name: 'Morning Meditation',
    description: '10 minutes of mindfulness',
    frequency: 'DAILY',
    targetCount: 1,
    color: '#6366f1',
    currentStreak: 3,
    longestStreak: 7,
    completedToday: false,
    recentLogs: [],
    createdAt: '2026-12-01T08:00:00Z',
    ...overrides,
  };
}

describe('HabitsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders habits and summary stats cards from the API', async () => {
    const initialHabits: HabitResponse[] = [
      buildHabit({
        id: 1,
        name: 'Morning Meditation',
        currentStreak: 4,
        longestStreak: 12,
        completedToday: true,
        recentLogs: [
          {
            id: 11,
            logDate: getTodayIsoDate(),
            completedCount: 1,
            notes: 'Focused session',
            createdAt: '2026-12-12T08:00:00Z',
          },
        ],
      }),
      buildHabit({
        id: 2,
        name: 'Read 20 Pages',
        description: 'Evening non-fiction reading',
        frequency: 'WEEKLY',
        targetCount: 3,
        color: '#10b981',
        currentStreak: 0,
        longestStreak: 5,
        completedToday: false,
      }),
    ];

    mockedHabitService.getHabits.mockResolvedValueOnce(initialHabits);

    render(<HabitsPage />);

    expect(await screen.findByText('Morning Meditation')).toBeInTheDocument();
    expect(screen.getByText('Read 20 Pages')).toBeInTheDocument();

    const summarySection = screen.getByLabelText('Habit summary metrics');
    expect(within(summarySection).getByText('Total Habits')).toBeInTheDocument();
    expect(within(summarySection).getByText('2')).toBeInTheDocument();
    expect(within(summarySection).getByText('Completed Today')).toBeInTheDocument();
    expect(within(summarySection).getByText('12d')).toBeInTheDocument();
  });

  it('creates a new habit through the modal form', async () => {
    mockedHabitService.getHabits.mockResolvedValueOnce([]);
    const createdHabit = buildHabit({
      id: 10,
      name: 'Hydration Goal',
      description: 'Drink 8 glasses of water',
      frequency: 'DAILY',
      targetCount: 8,
      color: '#10b981',
      currentStreak: 0,
      longestStreak: 0,
    });
    mockedHabitService.createHabit.mockResolvedValueOnce(createdHabit);

    render(<HabitsPage />);

    expect(await screen.findByText('No habits created yet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /new habit/i }));

    const nameInput = screen.getByLabelText(/habit name/i);
    fireEvent.change(nameInput, { target: { value: 'Hydration Goal' } });

    const descInput = screen.getByLabelText(/description/i);
    fireEvent.change(descInput, { target: { value: 'Drink 8 glasses of water' } });

    const targetInput = screen.getByLabelText(/target count/i);
    fireEvent.change(targetInput, { target: { value: '8' } });

    fireEvent.click(screen.getByRole('button', { name: 'Select color #10b981' }));
    fireEvent.click(screen.getByRole('button', { name: /create habit/i }));

    await waitFor(() => {
      expect(mockedHabitService.createHabit).toHaveBeenCalledWith({
        name: 'Hydration Goal',
        description: 'Drink 8 glasses of water',
        frequency: 'DAILY',
        targetCount: 8,
        color: '#10b981',
      });
    });

    expect(await screen.findByText('Hydration Goal')).toBeInTheDocument();
    expect(screen.getByText(/Created habit "Hydration Goal"/i)).toBeInTheDocument();
  });

  it('logs a habit completion and immediately refreshes streak and completedToday state', async () => {
    const habit = buildHabit({
      id: 3,
      name: 'Deep Work Block',
      currentStreak: 2,
      longestStreak: 5,
      completedToday: false,
    });
    const updatedHabit = buildHabit({
      id: 3,
      name: 'Deep Work Block',
      currentStreak: 3,
      longestStreak: 5,
      completedToday: true,
      recentLogs: [
        {
          id: 99,
          logDate: getTodayIsoDate(),
          completedCount: 1,
          notes: null,
          createdAt: '2026-12-12T09:00:00Z',
        },
      ],
    });

    mockedHabitService.getHabits.mockResolvedValueOnce([habit]);
    mockedHabitService.logHabit.mockResolvedValueOnce(updatedHabit);

    render(<HabitsPage />);

    expect(await screen.findByText('Deep Work Block')).toBeInTheDocument();
    expect(screen.getByText('2 days streak')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Log today for Deep Work Block' }));

    await waitFor(() => {
      expect(mockedHabitService.logHabit).toHaveBeenCalledWith(3, {
        logDate: getTodayIsoDate(),
        completedCount: 1,
      });
    });

    expect(await screen.findByText('Done today')).toBeInTheDocument();
    expect(screen.getByText('3 days streak')).toBeInTheDocument();
  });

  it('fetches and displays habit history logs in the history modal', async () => {
    const habit = buildHabit({ id: 5, name: 'Evening Walk' });
    const logs: HabitLogResponse[] = [
      {
        id: 201,
        logDate: '2026-12-12',
        completedCount: 1,
        notes: '30-minute neighborhood walk',
        createdAt: '2026-12-12T18:00:00Z',
      },
      {
        id: 200,
        logDate: '2026-12-11',
        completedCount: 2,
        notes: null,
        createdAt: '2026-12-11T18:00:00Z',
      },
    ];

    mockedHabitService.getHabits.mockResolvedValueOnce([habit]);
    mockedHabitService.getHabitLogs.mockResolvedValueOnce(logs);

    render(<HabitsPage />);

    expect(await screen.findByText('Evening Walk')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'View history for Evening Walk' }));

    await waitFor(() => {
      expect(mockedHabitService.getHabitLogs).toHaveBeenCalledWith(5);
    });

    expect(await screen.findByText('30-minute neighborhood walk')).toBeInTheDocument();
    expect(screen.getByText('+1')).toBeInTheDocument();
    expect(screen.getByText('+2')).toBeInTheDocument();
    expect(screen.getByText('No notes recorded')).toBeInTheDocument();
  });

  it('deletes a habit after confirmation dialog', async () => {
    const habit = buildHabit({ id: 7, name: 'Stretch Routine' });

    mockedHabitService.getHabits.mockResolvedValueOnce([habit]);
    mockedHabitService.deleteHabit.mockResolvedValueOnce();

    render(<HabitsPage />);

    expect(await screen.findByText('Stretch Routine')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Stretch Routine' }));

    expect(await screen.findByText('Delete habit?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete habit' }));

    await waitFor(() => {
      expect(mockedHabitService.deleteHabit).toHaveBeenCalledWith(7);
    });

    await waitFor(() => {
      expect(screen.queryByText('Stretch Routine')).not.toBeInTheDocument();
    });
    expect(screen.getByText(/Deleted habit "Stretch Routine"/i)).toBeInTheDocument();
  });
});
