// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarPage } from '../../pages/CalendarPage';
import { labelService } from '../../services/labelService';
import { projectService } from '../../services/projectService';
import { taskService } from '../../services/taskService';
import type { LabelResponse, ProjectResponse, TaskResponse } from '../../types/api';

vi.mock('../../services/taskService', () => ({
  taskService: {
    getTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    toggleTask: vi.fn(),
    deleteTask: vi.fn(),
  },
}));

vi.mock('../../services/projectService', () => ({
  projectService: {
    getProjects: vi.fn(),
  },
}));

vi.mock('../../services/labelService', () => ({
  labelService: {
    getLabels: vi.fn(),
  },
}));

function makeIsoDate(year: number, monthIndex: number, day: number): string {
  const d = new Date(year, monthIndex, day);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildSampleTask(overrides: Partial<TaskResponse> = {}): TaskResponse {
  const now = new Date();
  const defaultDue = makeIsoDate(now.getFullYear(), now.getMonth(), 15);
  return {
    id: 1,
    title: 'Prepare sprint demo',
    description: 'Walk through calendar & kanban features',
    status: 'TODO',
    priority: 'HIGH',
    dueDate: defaultDue,
    dueTime: '14:00:00',
    completedAt: null,
    position: 0,
    projectId: 10,
    projectName: 'Core Platform',
    projectColor: '#6366f1',
    labels: [{ id: 100, name: 'Frontend', color: '#0ea5e9', createdAt: '2026-01-01T00:00:00Z' }],
    subtasks: [],
    overdue: false,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

const SAMPLE_PROJECTS: ProjectResponse[] = [
  {
    id: 10,
    name: 'Core Platform',
    description: 'Main application',
    color: '#6366f1',
    deadline: null,
    archived: false,
    totalTasks: 5,
    completedTasks: 2,
    progressPercentage: 40,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_LABELS: LabelResponse[] = [
  { id: 100, name: 'Frontend', color: '#0ea5e9', createdAt: '2026-01-01T00:00:00Z' },
];

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

beforeEach(() => {
  vi.mocked(projectService.getProjects).mockResolvedValue(SAMPLE_PROJECTS);
  vi.mocked(labelService.getLabels).mockResolvedValue(SAMPLE_LABELS);
});

describe('CalendarPage', () => {
  it('loads tasks for visible date range and renders tasks with overdue indicator', async () => {
    const now = new Date();
    const due15 = makeIsoDate(now.getFullYear(), now.getMonth(), 15);
    const due10 = makeIsoDate(now.getFullYear(), now.getMonth(), 10);

    const tasks: TaskResponse[] = [
      buildSampleTask({ id: 1, title: 'Design review', dueDate: due15, overdue: false }),
      buildSampleTask({
        id: 2,
        title: 'Overdue audit',
        dueDate: due10,
        priority: 'URGENT',
        overdue: true,
      }),
    ];

    vi.mocked(taskService.getTasks).mockResolvedValue({
      content: tasks,
      page: 0,
      size: 200,
      totalElements: 2,
      totalPages: 1,
      last: true,
    });

    render(<CalendarPage />);

    expect(await screen.findByText(/Design review/)).toBeInTheDocument();
    expect(screen.getByText(/Overdue audit/)).toBeInTheDocument();

    expect(taskService.getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        startDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        endDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        size: 200,
      }),
    );

    const overdueCell = screen.getByTestId(`calendar-day-${due10}`);
    expect(within(overdueCell).getByLabelText('Overdue')).toBeInTheDocument();
  });

  it('toggles between Month and Week views and navigates Previous / Next / Today', async () => {
    vi.mocked(taskService.getTasks).mockResolvedValue({
      content: [buildSampleTask()],
      page: 0,
      size: 200,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });

    render(<CalendarPage />);

    await screen.findByTestId('calendar-month-grid');

    const now = new Date();
    const currentMonthTitle = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(now);
    expect(screen.getByRole('heading', { name: currentMonthTitle })).toBeInTheDocument();

    // Navigate to next month
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
    const nextMonthDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextMonthTitle = new Intl.DateTimeFormat('en-US', {
      month: 'long',
      year: 'numeric',
    }).format(nextMonthDate);
    expect(
      await screen.findByRole('heading', { name: nextMonthTitle }),
    ).toBeInTheDocument();

    // Navigate back with Today
    fireEvent.click(screen.getByRole('button', { name: 'Today' }));
    expect(
      await screen.findByRole('heading', { name: currentMonthTitle }),
    ).toBeInTheDocument();

    // Toggle to Week view
    fireEvent.click(screen.getByRole('button', { name: 'Week' }));
    expect(await screen.findByTestId('calendar-week-grid')).toBeInTheDocument();
    expect(screen.queryByTestId('calendar-month-grid')).not.toBeInTheDocument();

    // Navigate Previous week
    const callCountBeforePrev = vi.mocked(taskService.getTasks).mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Previous week' }));
    await waitFor(() => {
      expect(vi.mocked(taskService.getTasks).mock.calls.length).toBeGreaterThan(
        callCountBeforePrev,
      );
    });
  });

  it('creates a task pre-filled with the clicked calendar date and refreshes', async () => {
    const now = new Date();
    const targetIso = makeIsoDate(now.getFullYear(), now.getMonth(), 18);

    const createdTask = buildSampleTask({
      id: 42,
      title: 'Ship calendar tests',
      dueDate: targetIso,
      priority: 'MEDIUM',
    });

    vi.mocked(taskService.getTasks)
      .mockResolvedValueOnce({
        content: [],
        page: 0,
        size: 200,
        totalElements: 0,
        totalPages: 0,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [createdTask],
        page: 0,
        size: 200,
        totalElements: 1,
        totalPages: 1,
        last: true,
      });

    vi.mocked(taskService.createTask).mockResolvedValue(createdTask);

    render(<CalendarPage />);

    await screen.findByTestId('calendar-month-grid');

    // Click "+ Add" button on day 18
    fireEvent.click(screen.getByRole('button', { name: `Add task on ${targetIso}` }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Create Scheduled Task')).toBeInTheDocument();

    const dueDateInput = within(dialog).getByLabelText('Due date') as HTMLInputElement;
    expect(dueDateInput.value).toBe(targetIso);

    fireEvent.change(within(dialog).getByLabelText(/Task title/i), {
      target: { value: 'Ship calendar tests' },
    });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Create task' }));

    await waitFor(() => {
      expect(taskService.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Ship calendar tests',
          dueDate: targetIso,
        }),
      );
    });

    const targetDayCell = screen.getByTestId(`calendar-day-${targetIso}`);
    expect(
      await within(targetDayCell).findByText(/Ship calendar tests/),
    ).toBeInTheDocument();
  });

  it('opens task modal on chip click to toggle completion or reschedule dueDate', async () => {
    const now = new Date();
    const initialDate = makeIsoDate(now.getFullYear(), now.getMonth(), 12);
    const rescheduledDate = makeIsoDate(now.getFullYear(), now.getMonth(), 20);
    const task = buildSampleTask({ id: 7, title: 'API integration', dueDate: initialDate });
    const toggledTask = { ...task, status: 'COMPLETED' as const };
    const updatedTask = { ...task, dueDate: rescheduledDate };

    vi.mocked(taskService.getTasks)
      .mockResolvedValueOnce({
        content: [task],
        page: 0,
        size: 200,
        totalElements: 1,
        totalPages: 1,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [toggledTask],
        page: 0,
        size: 200,
        totalElements: 1,
        totalPages: 1,
        last: true,
      })
      .mockResolvedValueOnce({
        content: [updatedTask],
        page: 0,
        size: 200,
        totalElements: 1,
        totalPages: 1,
        last: true,
      });

    vi.mocked(taskService.toggleTask).mockResolvedValue(toggledTask);
    vi.mocked(taskService.updateTask).mockResolvedValue(updatedTask);

    render(<CalendarPage />);

    const chip = await screen.findByText(/API integration/);
    fireEvent.click(chip);

    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Mark complete' }));

    await waitFor(() => {
      expect(taskService.toggleTask).toHaveBeenCalledWith(7);
    });

    // Reopen and reschedule dueDate
    const initialDayCell = screen.getByTestId(`calendar-day-${initialDate}`);
    const refreshedChip = await within(initialDayCell).findByText(/API integration/);
    fireEvent.click(refreshedChip);

    const reopenedDialog = screen.getByRole('dialog');
    fireEvent.change(within(reopenedDialog).getByLabelText('Due date'), {
      target: { value: rescheduledDate },
    });
    fireEvent.click(within(reopenedDialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(taskService.updateTask).toHaveBeenCalledWith(
        7,
        expect.objectContaining({ dueDate: rescheduledDate }),
      );
    });
  });

  it('displays an error banner when loading tasks fails', async () => {
    vi.mocked(taskService.getTasks).mockRejectedValue(new Error('Network unavailable'));

    render(<CalendarPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
  });
});
