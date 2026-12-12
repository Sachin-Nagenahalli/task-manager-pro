import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from '../../components/layout/Sidebar';
import { PreferencesProvider } from '../../context/AppProviders';
import { AuthContext, PreferencesContext, TasksContext } from '../../context/contexts';
import { usePreferences } from '../../hooks/usePreferences';
import { AppRoutes } from '../../routes/AppRoutes';

vi.mock('../../services/dashboardService', () => ({
  dashboardService: {
    getSummary: vi.fn().mockResolvedValue({
      totalTasks: 0,
      completedTasks: 0,
      pendingTasks: 0,
      overdueTasks: 0,
      todayTasks: 0,
      completionRate: 0,
      priorityDistribution: {},
      upcomingDeadlines: [],
      projectProgress: [],
      recentActivity: [],
    }),
    getProductivity: vi.fn().mockResolvedValue([]),
  },
}));

function makeAuthValue(overrides = {}) {
  return {
    user: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,
    clearError: vi.fn(),
    login: vi.fn(),
    loginDemo: vi.fn(),
    register: vi.fn(),
    refreshProfile: vi.fn(),
    updateUser: vi.fn(),
    logout: vi.fn(),
    ...overrides,
  };
}

describe('Navigation and Theme integration', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('redirects unauthenticated users from protected routes to login', () => {
    render(
      <MemoryRouter initialEntries={['/kanban']}>
        <AuthContext.Provider value={makeAuthValue()}>
          <AppRoutes />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /sign in to taskflow/i })).toBeInTheDocument();
  });

  it('renders forgot password route when unauthenticated', () => {
    render(
      <MemoryRouter initialEntries={['/forgot-password']}>
        <AuthContext.Provider value={makeAuthValue()}>
          <AppRoutes />
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: /forgot your password\?/i })).toBeInTheDocument();
  });

  it('toggles light and dark theme class on documentElement via PreferencesProvider', async () => {
    function ThemeToggleHarness() {
      const { resolvedTheme, updatePreferences } = usePreferences();
      return (
        <button type="button" onClick={() => void updatePreferences({ theme: 'DARK' })}>
          Theme: {resolvedTheme}
        </button>
      );
    }

    render(
      <AuthContext.Provider value={makeAuthValue()}>
        <PreferencesProvider>
          <ThemeToggleHarness />
        </PreferencesProvider>
      </AuthContext.Provider>,
    );

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /theme: light/i }));
    await waitFor(() => {
      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });
  });

  it('renders all 14 application navigation links in Sidebar', () => {
    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={makeAuthValue({
            user: {
              id: 1,
              name: 'Alex Morgan',
              email: 'demo@taskflow.app',
              role: 'Product Lead',
              bio: null,
              createdAt: '2026-01-01T00:00:00Z',
            },
            isAuthenticated: true,
          })}
        >
          <TasksContext.Provider
            value={{
              tasks: [],
              projects: [],
              labels: [],
              stats: { total: 0, completed: 0, pending: 4, overdue: 0, completionRate: 0 },
              isLoading: false,
              error: null,
              clearError: vi.fn(),
              refreshTasks: vi.fn(),
              createTask: vi.fn(),
              updateTask: vi.fn(),
              deleteTask: vi.fn(),
              toggleTaskStatus: vi.fn(),
              updateTaskStatus: vi.fn(),
              bulkUpdateTasks: vi.fn(),
            }}
          >
            <PreferencesContext.Provider
              value={{
                preferences: {
                  theme: 'DARK',
                  emailNotifications: true,
                  pushReminders: true,
                  overdueAlerts: true,
                  dailyDigest: false,
                  defaultView: 'LIST',
                },
                resolvedTheme: 'dark',
                isLoading: false,
                error: null,
                updatePreferences: vi.fn(),
                resetPreferences: vi.fn(),
                refreshPreferences: vi.fn(),
              }}
            >
              <Sidebar isOpen={true} onClose={vi.fn()} />
            </PreferencesContext.Provider>
          </TasksContext.Provider>
        </AuthContext.Provider>
      </MemoryRouter>,
    );

    const expectedLinks = [
      'Dashboard',
      'Inbox',
      'My Tasks',
      'Today',
      'Upcoming',
      'Calendar',
      'Kanban',
      'Projects',
      'Labels',
      'Habits',
      'Analytics',
      'Notifications',
      'Profile',
      'Settings',
    ];

    for (const label of expectedLinks) {
      expect(screen.getByRole('link', { name: new RegExp(label, 'i') })).toBeInTheDocument();
    }
  });
});
