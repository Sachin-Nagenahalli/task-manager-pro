// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { KanbanPage } from '../../pages/KanbanPage';
import { labelService } from '../../services/labelService';
import { projectService } from '../../services/projectService';
import { taskService } from '../../services/taskService';
import type { LabelResponse, ProjectResponse, TaskResponse } from '../../types/api';

vi.mock('../../services/taskService', () => ({
  taskService: {
    getTasks: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    updateTaskStatus: vi.fn(),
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

const SAMPLE_PROJECTS: ProjectResponse[] = [
  {
    id: 1,
    name: 'Backend API',
    description: null,
    color: '#6366f1',
    deadline: null,
    archived: false,
    totalTasks: 3,
    completedTasks: 1,
    progressPercentage: 33,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    name: 'Mobile App',
    description: null,
    color: '#10b981',
    deadline: null,
    archived: false,
    totalTasks: 2,
    completedTasks: 0,
    progressPercentage: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  },
];

const SAMPLE_LABELS: LabelResponse[] = [
  { id: 11, name: 'Security', color: '#f43f5e', createdAt: '2026-01-01T00:00:00Z' },
];

const INITIAL_TASKS: TaskResponse[] = [
  {
    id: 101,
    title: 'Draft roadmap',
    description: 'Q1 priorities',
    status: 'BACKLOG',
    priority: 'LOW',
    dueDate: null,
    dueTime: null,
    completedAt: null,
    position: 0,
    projectId: 1,
    projectName: 'Backend API',
    projectColor: '#6366f1',
    labels: [],
    subtasks: [],
    overdue: false,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 102,
    title: 'Implement JWT filter',
    description: 'Validate access tokens',
    status: 'TODO',
    priority: 'URGENT',
    dueDate: '2026-12-20',
    dueTime: null,
    completedAt: null,
    position: 0,
    projectId: 1,
    projectName: 'Backend API',
    projectColor: '#6366f1',
    labels: [{ id: 11, name: 'Security', color: '#f43f5e', createdAt: '2026-01-01T00:00:00Z' }],
    subtasks: [{ id: 1, title: 'Unit tests', completed: true, position: 0 }],
    overdue: false,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 103,
    title: 'Build Kanban UI',
    description: 'Columns and drag drop',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueDate: '2026-12-22',
    dueTime: null,
    completedAt: null,
    position: 0,
    projectId: 2,
    projectName: 'Mobile App',
    projectColor: '#10b981',
    labels: [],
    subtasks: [],
    overdue: false,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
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
  vi.mocked(taskService.getTasks).mockResolvedValue({
    content: INITIAL_TASKS,
    page: 0,
    size: 200,
    totalElements: INITIAL_TASKS.length,
    totalPages: 1,
    last: true,
  });
});

describe('KanbanPage', () => {
  it('renders all 5 workflow columns and places tasks into matching columns', async () => {
    render(<KanbanPage />);

    const backlogCol = await screen.findByTestId('kanban-column-BACKLOG');
    const todoCol = screen.getByTestId('kanban-column-TODO');
    const inProgressCol = screen.getByTestId('kanban-column-IN_PROGRESS');
    const reviewCol = screen.getByTestId('kanban-column-REVIEW');
    const completedCol = screen.getByTestId('kanban-column-COMPLETED');

    expect(backlogCol).toBeInTheDocument();
    expect(todoCol).toBeInTheDocument();
    expect(inProgressCol).toBeInTheDocument();
    expect(reviewCol).toBeInTheDocument();
    expect(completedCol).toBeInTheDocument();

    expect(within(backlogCol).getByText('Draft roadmap')).toBeInTheDocument();
    expect(within(todoCol).getByText('Implement JWT filter')).toBeInTheDocument();
    expect(within(inProgressCol).getByText('Build Kanban UI')).toBeInTheDocument();
    expect(within(reviewCol).getByText('No tasks in Review')).toBeInTheDocument();
    expect(within(completedCol).getByText('No tasks in Completed')).toBeInTheDocument();
  });

  it('moves a card via HTML5 drag-and-drop and persists via updateTaskStatus', async () => {
    const movedTask: TaskResponse = {
      ...INITIAL_TASKS[1],
      status: 'REVIEW',
      position: 0,
    };
    vi.mocked(taskService.updateTaskStatus).mockResolvedValue(movedTask);

    render(<KanbanPage />);

    const card = await screen.findByTestId('kanban-card-102');
    const reviewCol = screen.getByTestId('kanban-column-REVIEW');

    const dataStore: Record<string, string> = {};
    const mockDataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: (key: string, val: string) => {
        dataStore[key] = val;
      },
      getData: (key: string) => dataStore[key] ?? '',
    };

    fireEvent.dragStart(card, { dataTransfer: mockDataTransfer });
    fireEvent.dragOver(reviewCol, { dataTransfer: mockDataTransfer });
    fireEvent.drop(reviewCol, { dataTransfer: mockDataTransfer });

    await waitFor(() => {
      expect(taskService.updateTaskStatus).toHaveBeenCalledWith(102, 'REVIEW', 0);
    });

    expect(within(reviewCol).getByText('Implement JWT filter')).toBeInTheDocument();
  });

  it('moves a card via accessible status dropdown and rolls back on API failure', async () => {
    vi.mocked(taskService.updateTaskStatus).mockRejectedValueOnce(
      new Error('Server rejected status transition'),
    );

    render(<KanbanPage />);

    const todoCol = await screen.findByTestId('kanban-column-TODO');
    const completedCol = screen.getByTestId('kanban-column-COMPLETED');

    const moveSelect = screen.getByLabelText('Move "Implement JWT filter" to column');
    fireEvent.change(moveSelect, { target: { value: 'COMPLETED' } });

    await waitFor(() => {
      expect(taskService.updateTaskStatus).toHaveBeenCalledWith(102, 'COMPLETED', 0);
    });

    // Should roll back to TODO and show error alert
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Server rejected status transition',
    );
    expect(within(todoCol).getByText('Implement JWT filter')).toBeInTheDocument();
    expect(within(completedCol).queryByText('Implement JWT filter')).not.toBeInTheDocument();
  });

  it('filters tasks by search, project, and priority', async () => {
    render(<KanbanPage />);

    await screen.findByTestId('kanban-card-101');

    fireEvent.change(screen.getByLabelText('Filter by project'), {
      target: { value: '2' },
    });
    expect(screen.queryByText('Draft roadmap')).not.toBeInTheDocument();
    expect(screen.getByText('Build Kanban UI')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('Draft roadmap')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter by priority'), {
      target: { value: 'URGENT' },
    });
    expect(screen.getByText('Implement JWT filter')).toBeInTheDocument();
    expect(screen.queryByText('Build Kanban UI')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Search tasks'), {
      target: { value: 'nonexistent' },
    });
    expect(screen.queryByText('Implement JWT filter')).not.toBeInTheDocument();
  });

  it('supports creating a task from a column and deleting via ConfirmDialog', async () => {
    const newTask: TaskResponse = {
      ...INITIAL_TASKS[0],
      id: 205,
      title: 'Write E2E smoke test',
      status: 'REVIEW',
      position: 0,
    };
    vi.mocked(taskService.createTask).mockResolvedValue(newTask);
    vi.mocked(taskService.deleteTask).mockResolvedValue();

    render(<KanbanPage />);

    await screen.findByTestId('kanban-column-REVIEW');

    // Quick add in REVIEW column
    fireEvent.click(screen.getByRole('button', { name: 'Add task to Review' }));

    const createDialog = screen.getByRole('dialog');
    fireEvent.change(within(createDialog).getByLabelText(/Task title/i), {
      target: { value: 'Write E2E smoke test' },
    });
    fireEvent.click(within(createDialog).getByRole('button', { name: 'Create task' }));

    await waitFor(() => {
      expect(taskService.createTask).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Write E2E smoke test',
          status: 'REVIEW',
        }),
      );
    });

    const reviewCol = screen.getByTestId('kanban-column-REVIEW');
    expect(within(reviewCol).getByText('Write E2E smoke test')).toBeInTheDocument();

    // Delete task via ConfirmDialog
    fireEvent.click(screen.getByRole('button', { name: 'Delete "Write E2E smoke test"' }));
    const confirmDialog = screen.getByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Delete task' }));

    await waitFor(() => {
      expect(taskService.deleteTask).toHaveBeenCalledWith(205);
    });
    expect(within(reviewCol).queryByText('Write E2E smoke test')).not.toBeInTheDocument();
  });
});
