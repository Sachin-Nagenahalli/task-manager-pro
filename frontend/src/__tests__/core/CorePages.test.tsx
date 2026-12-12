// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import type { ReactNode } from 'react';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Login } from '../../components/auth/Login';
import { AuthProvider, PreferencesProvider, TasksProvider } from '../../context/AppProviders';
import { DashboardPage } from '../../pages/DashboardPage';
import { InboxPage } from '../../pages/InboxPage';
import { TasksPage } from '../../pages/TasksPage';
import { TodayPage } from '../../pages/TodayPage';
import { UpcomingPage } from '../../pages/UpcomingPage';
import { apiClient, clearAuthSession, setAuthSession } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { labelService } from '../../services/labelService';
import { projectService } from '../../services/projectService';
import { taskService } from '../../services/taskService';
import type {
  AuthResponse,
  DashboardSummaryResponse,
  LabelResponse,
  PageResponse,
  PreferencesResponse,
  ProductivityPoint,
  ProjectResponse,
  TaskResponse,
} from '../../types/api';

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="recharts-container">{children}</div>
  ),
  BarChart: ({ children }: { children: ReactNode }) => (
    <div data-testid="recharts-barchart">{children}</div>
  ),
  Bar: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
  Legend: () => <div />,
}));

const MOCK_AUTH_RESPONSE: AuthResponse = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
  tokenType: 'Bearer',
  expiresInMs: 900000,
  user: {
    id: 1,
    name: 'Alex Morgan',
    email: 'demo@taskflow.app',
    role: 'Product Lead',
    bio: 'Leading sprints',
    createdAt: '2026-12-01T10:00:00Z',
  },
};

const MOCK_PROJECTS: ProjectResponse[] = [
  {
    id: 10,
    name: 'Backend API',
    description: 'Spring Boot services',
    color: '#6366f1',
    deadline: '2026-12-30',
    archived: false,
    totalTasks: 4,
    completedTasks: 3,
    progressPercentage: 75,
    createdAt: '2026-12-01T10:00:00Z',
    updatedAt: '2026-12-10T10:00:00Z',
  },
];

const MOCK_LABELS: LabelResponse[] = [
  { id: 100, name: 'urgent', color: '#ef4444', createdAt: '2026-12-01T10:00:00Z' },
  { id: 101, name: 'frontend', color: '#3b82f6', createdAt: '2026-12-01T10:00:00Z' },
];

const MOCK_TASKS: TaskResponse[] = [
  {
    id: 1,
    title: 'Ship JWT Auth',
    description: 'Connect login and refresh flow',
    status: 'IN_PROGRESS',
    priority: 'HIGH',
    dueDate: '2026-12-20',
    dueTime: '14:00:00',
    completedAt: null,
    position: 0,
    projectId: 10,
    projectName: 'Backend API',
    projectColor: '#6366f1',
    labels: [MOCK_LABELS[0]],
    subtasks: [
      { id: 11, title: 'Token interceptor', completed: true, position: 0 },
      { id: 12, title: 'Logout event', completed: false, position: 1 },
    ],
    overdue: false,
    createdAt: '2026-12-10T09:00:00Z',
    updatedAt: '2026-12-10T09:00:00Z',
  },
  {
    id: 2,
    title: 'Triage unassigned notes',
    description: 'Move notes into sprint projects',
    status: 'TODO',
    priority: 'MEDIUM',
    dueDate: '2026-12-21',
    dueTime: null,
    completedAt: null,
    position: 1,
    projectId: null,
    projectName: null,
    projectColor: null,
    labels: [],
    subtasks: [],
    overdue: false,
    createdAt: '2026-12-11T09:00:00Z',
    updatedAt: '2026-12-11T09:00:00Z',
  },
];

const MOCK_PREFERENCES: PreferencesResponse = {
  theme: 'LIGHT',
  emailNotifications: true,
  pushReminders: true,
  overdueAlerts: true,
  dailyDigest: false,
  defaultView: 'list',
};

const MOCK_SUMMARY: DashboardSummaryResponse = {
  totalTasks: 12,
  completedTasks: 7,
  pendingTasks: 5,
  overdueTasks: 1,
  todayTasks: 2,
  completionRate: 58,
  priorityDistribution: { URGENT: 2, HIGH: 4, MEDIUM: 4, LOW: 2 },
  upcomingDeadlines: [MOCK_TASKS[0]],
  projectProgress: MOCK_PROJECTS,
  recentActivity: [
    {
      id: 501,
      entityType: 'TASK',
      entityId: 1,
      action: 'UPDATED',
      description: 'Updated task "Ship JWT Auth"',
      createdAt: '2026-12-12T12:00:00Z',
    },
  ],
};

const MOCK_PRODUCTIVITY: ProductivityPoint[] = [
  { label: 'Mon', completed: 2, created: 3 },
  { label: 'Tue', completed: 4, created: 2 },
];

function makePageResponse(content: TaskResponse[]): PageResponse<TaskResponse> {
  return {
    content,
    page: 0,
    size: 12,
    totalElements: content.length,
    totalPages: 1,
    last: true,
  };
}

beforeAll(() => {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  if (typeof HTMLDialogElement !== 'undefined') {
    HTMLDialogElement.prototype.showModal = function showModal() {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function close() {
      this.removeAttribute('open');
    };
  }
});

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.spyOn(projectService, 'getProjects').mockResolvedValue(MOCK_PROJECTS);
  vi.spyOn(labelService, 'getLabels').mockResolvedValue(MOCK_LABELS);
  vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
    if (url === '/settings/preferences') {
      return { data: MOCK_PREFERENCES };
    }
    if (url === '/dashboard/summary') {
      return { data: MOCK_SUMMARY };
    }
    if (url === '/dashboard/productivity') {
      return { data: MOCK_PRODUCTIVITY };
    }
    return { data: {} };
  });
});

afterEach(() => {
  cleanup();
  clearAuthSession();
});

function renderWithProviders(ui: React.ReactElement, initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>
        <PreferencesProvider>
          <TasksProvider>{ui}</TasksProvider>
        </PreferencesProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('Core Frontend Pages & Auth', () => {
  describe('Login component', () => {
    it('validates empty fields and invalid email format before submitting', async () => {
      const loginSpy = vi.spyOn(authService, 'login');
      renderWithProviders(
        <Routes>
          <Route path="/login" element={<Login />} />
        </Routes>,
        ['/login'],
      );

      fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));
      expect(await screen.findByText('Email address is required.')).toBeInTheDocument();
      expect(screen.getByText('Password is required.')).toBeInTheDocument();
      expect(loginSpy).not.toHaveBeenCalled();

      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: 'invalid-email' },
      });
      fireEvent.blur(screen.getByLabelText(/Email address/i));
      expect(
        await screen.findByText('Enter an email address like name@company.com.'),
      ).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
        'href',
        '/forgot-password',
      );
    });

    it('submits credentials via authService.login and navigates on success', async () => {
      const loginSpy = vi
        .spyOn(authService, 'login')
        .mockResolvedValue(MOCK_AUTH_RESPONSE);
      vi.spyOn(taskService, 'getTasks').mockResolvedValue(makePageResponse(MOCK_TASKS));

      renderWithProviders(
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<div>Dashboard Home</div>} />
        </Routes>,
        ['/login'],
      );

      fireEvent.change(screen.getByLabelText(/Email address/i), {
        target: { value: 'alex@taskflow.app' },
      });
      fireEvent.change(screen.getByLabelText(/^Password/i), {
        target: { value: 'Password1!' },
      });
      fireEvent.click(screen.getByRole('button', { name: /^Sign in$/i }));

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith('alex@taskflow.app', 'Password1!');
      });
      expect(await screen.findByText('Dashboard Home')).toBeInTheDocument();
      expect(localStorage.getItem('taskflow_access_token_v1')).toBe('mock-access-token');
    });

    it('logs in with demo credentials when demo button is clicked', async () => {
      const loginSpy = vi
        .spyOn(authService, 'login')
        .mockResolvedValue(MOCK_AUTH_RESPONSE);
      vi.spyOn(taskService, 'getTasks').mockResolvedValue(makePageResponse(MOCK_TASKS));

      renderWithProviders(
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<div>Dashboard Home</div>} />
        </Routes>,
        ['/login'],
      );

      fireEvent.click(
        screen.getByRole('button', { name: /Continue with Demo Account/i }),
      );

      await waitFor(() => {
        expect(loginSpy).toHaveBeenCalledWith('demo@taskflow.app', 'Password1!');
      });
      expect(await screen.findByText('Dashboard Home')).toBeInTheDocument();
    });
  });

  describe('DashboardPage', () => {
    it('renders summary KPIs, productivity chart, project progress, and recent activity', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      vi.spyOn(taskService, 'getTasks').mockResolvedValue(makePageResponse(MOCK_TASKS));

      renderWithProviders(<DashboardPage />);

      expect(await screen.findByText('Welcome back, Alex')).toBeInTheDocument();
      expect(screen.getByText('Total Tasks')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('58% completion rate')).toBeInTheDocument();
      expect(screen.getByText('7-Day Productivity Trend')).toBeInTheDocument();
      expect(screen.getByTestId('recharts-barchart')).toBeInTheDocument();
      expect(screen.getAllByText('Backend API').length).toBeGreaterThanOrEqual(1);
      expect(screen.getByText('3/4 (75%)')).toBeInTheDocument();
      expect(screen.getByText('Updated task "Ship JWT Auth"')).toBeInTheDocument();
      expect(screen.getByText('Ship JWT Auth')).toBeInTheDocument();
    });

    it('displays an error banner when dashboard summary fails to load', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      vi.spyOn(taskService, 'getTasks').mockResolvedValue(makePageResponse([]));
      vi.spyOn(apiClient, 'get').mockImplementation(async (url: string) => {
        if (url === '/settings/preferences') return { data: MOCK_PREFERENCES };
        throw new Error('Network unavailable');
      });

      renderWithProviders(<DashboardPage />);

      expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
      expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();
    });
  });

  describe('InboxPage', () => {
    it('loads dueFilter="inbox" tasks, creates a new task, and deletes via confirmation dialog', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      const inboxTask = MOCK_TASKS[1];
      const getTasksSpy = vi
        .spyOn(taskService, 'getTasks')
        .mockResolvedValue(makePageResponse([inboxTask]));
      const createSpy = vi.spyOn(taskService, 'createTask').mockResolvedValue({
        ...inboxTask,
        id: 99,
        title: 'Review design specs',
      });
      const deleteSpy = vi.spyOn(taskService, 'deleteTask').mockResolvedValue();

      renderWithProviders(<InboxPage />);

      expect(await screen.findByText('Triage unassigned notes')).toBeInTheDocument();
      expect(getTasksSpy).toHaveBeenCalledWith(
        expect.objectContaining({ dueFilter: 'inbox' }),
      );

      // Create task via modal
      fireEvent.click(screen.getByRole('button', { name: /Add Inbox Task/i }));
      const dialog = screen.getByRole('dialog');
      fireEvent.change(within(dialog).getByLabelText(/Task title/i), {
        target: { value: 'Review design specs' },
      });
      fireEvent.click(within(dialog).getByRole('button', { name: /Create task/i }));

      await waitFor(() => {
        expect(createSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Review design specs',
            projectId: null,
          }),
        );
      });

      // Delete task via ConfirmDialog
      fireEvent.click(
        screen.getByRole('button', { name: /Delete task "Triage unassigned notes"/i }),
      );
      const confirmModal = screen.getByRole('dialog');
      fireEvent.click(
        within(confirmModal).getByRole('button', { name: /^Delete task$/i }),
      );

      await waitFor(() => {
        expect(deleteSpy).toHaveBeenCalledWith(2);
      });
      expect(await screen.findByRole('status')).toHaveTextContent('Task deleted.');
    });
  });

  describe('TasksPage (My Tasks)', () => {
    it('supports filtering, view switching (Kanban & Agenda), and bulk completion', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      const getTasksSpy = vi
        .spyOn(taskService, 'getTasks')
        .mockResolvedValue(makePageResponse(MOCK_TASKS));
      const bulkSpy = vi.spyOn(taskService, 'bulkUpdate').mockResolvedValue([
        { ...MOCK_TASKS[0], status: 'COMPLETED' },
      ]);

      renderWithProviders(<TasksPage />);

      expect(await screen.findByText('Ship JWT Auth')).toBeInTheDocument();
      expect(screen.getByText('1/2 subtasks')).toBeInTheDocument();

      // Filter by search
      fireEvent.change(screen.getByLabelText(/Search tasks/i), {
        target: { value: 'JWT' },
      });
      await waitFor(() => {
        expect(getTasksSpy).toHaveBeenCalledWith(
          expect.objectContaining({ search: 'JWT' }),
        );
      });

      // Bulk select and complete
      fireEvent.click(screen.getByLabelText(/Select task "Ship JWT Auth"/i));
      fireEvent.click(screen.getByRole('button', { name: /Mark completed/i }));
      await waitFor(() => {
        expect(bulkSpy).toHaveBeenCalledWith({
          taskIds: [1],
          status: 'COMPLETED',
        });
      });
      expect(await screen.findByRole('status')).toHaveTextContent(
        'Marked 1 task(s) as completed.',
      );

      // Switch to Kanban view
      fireEvent.click(screen.getByRole('button', { name: /^Kanban$/i }));
      expect(await screen.findByLabelText('Embedded Kanban board')).toBeInTheDocument();

      // Switch to Agenda view
      fireEvent.click(screen.getByRole('button', { name: /^Agenda$/i }));
      expect(await screen.findByLabelText('Embedded Agenda view')).toBeInTheDocument();
    });
  });

  describe('TodayPage & UpcomingPage', () => {
    it('renders TodayPage with overdue and today tasks', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      const overdueTask: TaskResponse = {
        ...MOCK_TASKS[0],
        id: 21,
        title: 'Overdue security audit',
        overdue: true,
        dueDate: '2026-12-01',
      };
      const todayTask: TaskResponse = {
        ...MOCK_TASKS[1],
        id: 22,
        title: 'Daily standup prep',
        overdue: false,
      };
      vi.spyOn(taskService, 'getTasks').mockImplementation(async (params) => {
        if (params?.dueFilter === 'overdue') return makePageResponse([overdueTask]);
        if (params?.dueFilter === 'today') return makePageResponse([todayTask]);
        return makePageResponse([overdueTask, todayTask]);
      });

      renderWithProviders(<TodayPage />);

      expect(await screen.findByText('Overdue security audit')).toBeInTheDocument();
      expect(screen.getByText('Daily standup prep')).toBeInTheDocument();
      expect(screen.getByText('Overdue (1)')).toBeInTheDocument();
    });

    it('renders UpcomingPage grouped by due date and filters by priority', async () => {
      setAuthSession(MOCK_AUTH_RESPONSE);
      const getTasksSpy = vi
        .spyOn(taskService, 'getTasks')
        .mockResolvedValue(makePageResponse([MOCK_TASKS[0]]));

      renderWithProviders(<UpcomingPage />);

      expect(await screen.findByText('Ship JWT Auth')).toBeInTheDocument();

      fireEvent.change(screen.getByLabelText(/Filter by priority/i), {
        target: { value: 'HIGH' },
      });

      await waitFor(() => {
        expect(getTasksSpy).toHaveBeenCalledWith(
          expect.objectContaining({
            dueFilter: 'upcoming',
            priority: 'HIGH',
          }),
        );
      });
    });
  });
});
