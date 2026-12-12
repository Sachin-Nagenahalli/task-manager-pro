// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AnalyticsPage } from '../../pages/AnalyticsPage';
import { analyticsService } from '../../services/analyticsService';
import type { AnalyticsResponse } from '../../types/api';

vi.mock('../../services/analyticsService', () => ({
  analyticsService: {
    getWeekly: vi.fn(),
    getMonthly: vi.fn(),
  },
}));

vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: ReactNode }) => (
      <div style={{ width: 600, height: 280 }}>{children}</div>
    ),
  };
});

const mockedAnalyticsService = vi.mocked(analyticsService);

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

afterEach(() => {
  cleanup();
});

const WEEKLY_MOCK: AnalyticsResponse = {
  period: 'weekly',
  totalTasks: 24,
  completedTasks: 18,
  overdueTasks: 2,
  completionPercentage: 75,
  trend: [
    { label: 'Mon', created: 4, completed: 3 },
    { label: 'Tue', created: 6, completed: 5 },
    { label: 'Wed', created: 5, completed: 4 },
  ],
  priorityDistribution: {
    LOW: 4,
    MEDIUM: 10,
    HIGH: 7,
    URGENT: 3,
  },
  projectCompletion: [
    { projectName: 'Core Platform', color: '#6366f1', completed: 10, remaining: 3 },
    { projectName: 'Mobile App', color: '#10b981', completed: 8, remaining: 3 },
  ],
};

const MONTHLY_MOCK: AnalyticsResponse = {
  period: 'monthly',
  totalTasks: 80,
  completedTasks: 64,
  overdueTasks: 5,
  completionPercentage: 80,
  trend: [
    { label: 'Week 1', created: 20, completed: 15 },
    { label: 'Week 2', created: 22, completed: 18 },
  ],
  priorityDistribution: {
    LOW: 15,
    MEDIUM: 30,
    HIGH: 25,
    URGENT: 10,
  },
  projectCompletion: [
    { projectName: 'Core Platform', color: '#6366f1', completed: 40, remaining: 8 },
  ],
};

describe('AnalyticsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads weekly analytics on mount and renders summary stats and chart containers', async () => {
    mockedAnalyticsService.getWeekly.mockResolvedValueOnce(WEEKLY_MOCK);

    render(<AnalyticsPage />);

    await waitFor(() => {
      expect(mockedAnalyticsService.getWeekly).toHaveBeenCalledTimes(1);
    });

    const summarySection = await screen.findByLabelText('Analytics summary metrics');
    expect(within(summarySection).getByText('24')).toBeInTheDocument();
    expect(within(summarySection).getByText('18')).toBeInTheDocument();
    expect(within(summarySection).getByText('2')).toBeInTheDocument();
    expect(within(summarySection).getByText('75%')).toBeInTheDocument();

    expect(screen.getByTestId('trend-chart-container')).toBeInTheDocument();
    expect(screen.getByTestId('project-chart-container')).toBeInTheDocument();
    expect(screen.getByTestId('priority-chart-container')).toBeInTheDocument();

    expect(screen.getByText('Completion vs Created Trend')).toBeInTheDocument();
    expect(screen.getByText('Project Productivity')).toBeInTheDocument();
    expect(screen.getByText('Priority Distribution')).toBeInTheDocument();
  });

  it('toggles between weekly and monthly periods and calls the corresponding API endpoints', async () => {
    mockedAnalyticsService.getWeekly.mockResolvedValue(WEEKLY_MOCK);
    mockedAnalyticsService.getMonthly.mockResolvedValue(MONTHLY_MOCK);

    render(<AnalyticsPage />);

    expect(await screen.findByText('24')).toBeInTheDocument();

    const monthlyButton = screen.getByRole('button', { name: 'Monthly' });
    fireEvent.click(monthlyButton);

    await waitFor(() => {
      expect(mockedAnalyticsService.getMonthly).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText('80')).toBeInTheDocument();
    expect(screen.getByText('64')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();

    const weeklyButton = screen.getByRole('button', { name: 'Weekly' });
    fireEvent.click(weeklyButton);

    await waitFor(() => {
      expect(mockedAnalyticsService.getWeekly).toHaveBeenCalledTimes(2);
    });

    expect(await screen.findByText('24')).toBeInTheDocument();
  });

  it('renders error alert and retries when the analytics API fails', async () => {
    mockedAnalyticsService.getWeekly
      .mockRejectedValueOnce(new Error('Network timeout'))
      .mockResolvedValueOnce(WEEKLY_MOCK);

    render(<AnalyticsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network timeout');

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(mockedAnalyticsService.getWeekly).toHaveBeenCalledTimes(2);
    });

    expect(await screen.findByText('24')).toBeInTheDocument();
  });
});
