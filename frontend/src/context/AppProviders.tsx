import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AuthContext,
  PreferencesContext,
  TasksContext,
  type AuthResult,
} from './contexts';
import { useAuth } from '../hooks/useAuth';
import {
  apiClient,
  clearAuthSession,
  extractApiErrorMessage,
  getAccessToken,
  getStoredAuthUser,
  setAuthSession,
} from '../services/apiClient';
import { authService } from '../services/authService';
import { labelService } from '../services/labelService';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskService';
import type {
  ApiUser,
  BulkTaskUpdateRequest,
  LabelResponse,
  PreferencesRequest,
  PreferencesResponse,
  ProjectResponse,
  TaskRequest,
  TaskResponse,
  TaskStatus,
  ThemeMode,
} from '../types/api';
import type { TaskStats } from '../types/task';
import type { LoginCredentials, RegisterPayload } from '../types/user';
import { getTodayIsoDate } from '../utils/dateUtils';

interface ProviderProps {
  children: ReactNode;
}

const DEMO_CREDENTIALS = {
  email: 'demo@taskflow.app',
  password: 'Password1!',
} as const;

const PREFERENCES_STORAGE_KEY = 'taskflow_preferences_v1';
const THEME_STORAGE_KEY = 'taskflow_theme_v1';
const AUTH_USER_STORAGE_KEY = 'taskflow_user_v1';

const DEFAULT_PREFERENCES: PreferencesResponse = {
  theme: 'LIGHT',
  emailNotifications: true,
  pushReminders: true,
  overdueAlerts: true,
  dailyDigest: false,
  defaultView: 'list',
};

function normalizeThemeMode(value: unknown): ThemeMode {
  if (typeof value === 'string') {
    const upper = value.toUpperCase();
    if (upper === 'LIGHT' || upper === 'DARK' || upper === 'SYSTEM') {
      return upper;
    }
  }
  return 'LIGHT';
}

function readLocalPreferences(): PreferencesResponse {
  try {
    const raw = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    const rawTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PREFERENCES,
        theme: normalizeThemeMode(rawTheme),
      };
    }
    const parsed = JSON.parse(raw) as Partial<PreferencesResponse>;
    return {
      theme: normalizeThemeMode(parsed.theme ?? rawTheme),
      emailNotifications:
        typeof parsed.emailNotifications === 'boolean'
          ? parsed.emailNotifications
          : DEFAULT_PREFERENCES.emailNotifications,
      pushReminders:
        typeof parsed.pushReminders === 'boolean'
          ? parsed.pushReminders
          : DEFAULT_PREFERENCES.pushReminders,
      overdueAlerts:
        typeof parsed.overdueAlerts === 'boolean'
          ? parsed.overdueAlerts
          : DEFAULT_PREFERENCES.overdueAlerts,
      dailyDigest:
        typeof parsed.dailyDigest === 'boolean'
          ? parsed.dailyDigest
          : DEFAULT_PREFERENCES.dailyDigest,
      defaultView:
        typeof parsed.defaultView === 'string' && parsed.defaultView.trim()
          ? parsed.defaultView
          : DEFAULT_PREFERENCES.defaultView,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function writeLocalPreferences(preferences: PreferencesResponse): void {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
    window.localStorage.setItem(THEME_STORAGE_KEY, preferences.theme);
  } catch {
    // Ignore storage quota or private-mode errors safely
  }
}

function getInitialUser(): ApiUser | null {
  const token = getAccessToken();
  const storedUser = getStoredAuthUser<ApiUser>();
  if (!token || !storedUser) {
    if (storedUser && !token) {
      clearAuthSession();
    }
    return null;
  }
  return storedUser;
}

export function AuthProvider({ children }: ProviderProps) {
  const [user, setUser] = useState<ApiUser | null>(() => getInitialUser());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUser(null);
    setError(null);
  }, []);

  useEffect(() => {
    const handleAuthExpired = () => {
      clearAuthSession();
      setUser(null);
      setError('Your session expired. Please sign in again.');
    };

    window.addEventListener('taskflow:auth-expired', handleAuthExpired);
    return () => {
      window.removeEventListener('taskflow:auth-expired', handleAuthExpired);
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthResult> => {
    setIsLoading(true);
    setError(null);
    try {
      const auth = await authService.login(
        credentials.email.trim(),
        credentials.password,
      );
      setAuthSession(auth);
      setUser(auth.user);
      return { ok: true };
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Invalid email or password. Please check your credentials.',
      );
      setError(message);
      return { ok: false, error: message };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loginDemo = useCallback(async (): Promise<AuthResult> => {
    return login(DEMO_CREDENTIALS);
  }, [login]);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthResult> => {
    setIsLoading(true);
    setError(null);
    try {
      const auth = await authService.register({
        name: payload.name.trim(),
        email: payload.email.trim(),
        password: payload.password,
        role: payload.role?.trim() || undefined,
      });
      setAuthSession(auth);
      setUser(auth.user);
      return { ok: true };
    } catch (err) {
      const message = extractApiErrorMessage(
        err,
        'Could not create account. Please try again.',
      );
      setError(message);
      return { ok: false, error: message };
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateUser = useCallback((nextUser: ApiUser) => {
    setUser(nextUser);
    try {
      window.localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(nextUser));
    } catch {
      // Ignore storage error
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<ApiUser | null> => {
    if (!getAccessToken()) {
      return null;
    }
    try {
      const response = await apiClient.get<ApiUser>('/settings/profile');
      updateUser(response.data);
      return response.data;
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to refresh profile.'));
      return null;
    }
  }, [updateUser]);

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: user !== null,
      isLoading,
      error,
      login,
      loginDemo,
      register,
      logout,
      refreshProfile,
      updateUser,
      clearError,
    }),
    [
      user,
      isLoading,
      error,
      login,
      loginDemo,
      register,
      logout,
      refreshProfile,
      updateUser,
      clearError,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function PreferencesProvider({ children }: ProviderProps) {
  const { isAuthenticated } = useAuth();
  const [preferences, setPreferences] = useState<PreferencesResponse>(() =>
    readLocalPreferences(),
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    writeLocalPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const resolvedTheme: 'light' | 'dark' = useMemo(() => {
    if (preferences.theme === 'SYSTEM') {
      return systemPrefersDark ? 'dark' : 'light';
    }
    return preferences.theme === 'DARK' ? 'dark' : 'light';
  }, [preferences.theme, systemPrefersDark]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
  }, [resolvedTheme]);

  const refreshPreferences = useCallback(async () => {
    if (!isAuthenticated) {
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<PreferencesResponse>('/settings/preferences');
      const normalized: PreferencesResponse = {
        ...DEFAULT_PREFERENCES,
        ...response.data,
        theme: normalizeThemeMode(response.data.theme),
      };
      setPreferences(normalized);
      writeLocalPreferences(normalized);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load preferences.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    let cancelled = false;
    apiClient
      .get<PreferencesResponse>('/settings/preferences')
      .then((response) => {
        if (cancelled) return;
        const normalized: PreferencesResponse = {
          ...DEFAULT_PREFERENCES,
          ...response.data,
          theme: normalizeThemeMode(response.data.theme),
        };
        setPreferences(normalized);
        writeLocalPreferences(normalized);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Failed to load preferences.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const updatePreferences = useCallback(
    async (updates: PreferencesRequest): Promise<PreferencesResponse> => {
      const nextLocal: PreferencesResponse = {
        ...preferences,
        ...updates,
        theme: updates.theme ? normalizeThemeMode(updates.theme) : preferences.theme,
      };
      setPreferences(nextLocal);
      writeLocalPreferences(nextLocal);

      if (!isAuthenticated) {
        return nextLocal;
      }

      setError(null);
      try {
        const response = await apiClient.put<PreferencesResponse>(
          '/settings/preferences',
          nextLocal,
        );
        const synced: PreferencesResponse = {
          ...DEFAULT_PREFERENCES,
          ...response.data,
          theme: normalizeThemeMode(response.data.theme),
        };
        setPreferences(synced);
        writeLocalPreferences(synced);
        return synced;
      } catch (err) {
        setError(extractApiErrorMessage(err, 'Failed to save preferences.'));
        throw err;
      }
    },
    [isAuthenticated, preferences],
  );

  const resetPreferences = useCallback(async () => {
    await updatePreferences(DEFAULT_PREFERENCES);
  }, [updatePreferences]);

  const value = useMemo(
    () => ({
      preferences,
      resolvedTheme,
      isLoading,
      error,
      updatePreferences,
      resetPreferences,
      refreshPreferences,
    }),
    [
      preferences,
      resolvedTheme,
      isLoading,
      error,
      updatePreferences,
      resetPreferences,
      refreshPreferences,
    ],
  );

  return (
    <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
  );
}

export function TasksProvider({ children }: ProviderProps) {
  const { isAuthenticated } = useAuth();
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [projects, setProjects] = useState<ProjectResponse[]>([]);
  const [labels, setLabels] = useState<LabelResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => setError(null), []);

  const refreshTasks = useCallback(async () => {
    if (!isAuthenticated) {
      setTasks([]);
      setProjects([]);
      setLabels([]);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [tasksPage, projectList, labelList] = await Promise.all([
        taskService.getTasks({ size: 200 }),
        projectService.getProjects(),
        labelService.getLabels(),
      ]);
      setTasks(tasksPage.content);
      setProjects(projectList);
      setLabels(labelList);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load workspace tasks.'));
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }
    let cancelled = false;
    Promise.all([
      taskService.getTasks({ size: 200 }),
      projectService.getProjects(),
      labelService.getLabels(),
    ])
      .then(([tasksPage, projectList, labelList]) => {
        if (cancelled) return;
        setTasks(tasksPage.content);
        setProjects(projectList);
        setLabels(labelList);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Failed to load workspace tasks.'));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const refreshProjectsQuietly = useCallback(async () => {
    try {
      const projectList = await projectService.getProjects();
      setProjects(projectList);
    } catch {
      // Non-blocking project stats refresh
    }
  }, []);

  const activeTasks = useMemo(
    () => (isAuthenticated ? tasks : []),
    [isAuthenticated, tasks],
  );
  const activeProjects = useMemo(
    () => (isAuthenticated ? projects : []),
    [isAuthenticated, projects],
  );
  const activeLabels = useMemo(
    () => (isAuthenticated ? labels : []),
    [isAuthenticated, labels],
  );

  const stats: TaskStats = useMemo(() => {
    const today = getTodayIsoDate();
    const total = activeTasks.length;
    let completed = 0;
    let overdue = 0;

    for (const task of activeTasks) {
      if (task.status === 'COMPLETED') {
        completed += 1;
      } else if (task.overdue || (Boolean(task.dueDate) && task.dueDate! < today)) {
        overdue += 1;
      }
    }

    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      total,
      completed,
      pending,
      overdue,
      completionRate,
    };
  }, [activeTasks]);

  const createTask = useCallback(
    async (payload: TaskRequest): Promise<TaskResponse> => {
      const created = await taskService.createTask(payload);
      setTasks((prev) => [created, ...prev]);
      if (created.projectId !== null) {
        void refreshProjectsQuietly();
      }
      return created;
    },
    [refreshProjectsQuietly],
  );

  const updateTask = useCallback(
    async (id: number, payload: TaskRequest): Promise<TaskResponse> => {
      const updated = await taskService.updateTask(id, payload);
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)));
      void refreshProjectsQuietly();
      return updated;
    },
    [refreshProjectsQuietly],
  );

  const deleteTask = useCallback(
    async (id: number): Promise<void> => {
      await taskService.deleteTask(id);
      setTasks((prev) => prev.filter((task) => task.id !== id));
      void refreshProjectsQuietly();
    },
    [refreshProjectsQuietly],
  );

  const toggleTaskStatus = useCallback(
    async (id: number): Promise<TaskResponse> => {
      const updated = await taskService.toggleTask(id);
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)));
      void refreshProjectsQuietly();
      return updated;
    },
    [refreshProjectsQuietly],
  );

  const updateTaskStatus = useCallback(
    async (id: number, status: TaskStatus, position?: number): Promise<TaskResponse> => {
      const updated = await taskService.updateTaskStatus(id, status, position);
      setTasks((prev) => prev.map((task) => (task.id === id ? updated : task)));
      void refreshProjectsQuietly();
      return updated;
    },
    [refreshProjectsQuietly],
  );

  const bulkUpdateTasks = useCallback(
    async (payload: BulkTaskUpdateRequest): Promise<TaskResponse[]> => {
      const updatedList = await taskService.bulkUpdate(payload);
      const byId = new Map(updatedList.map((t) => [t.id, t]));
      setTasks((prev) => prev.map((task) => byId.get(task.id) ?? task));
      void refreshProjectsQuietly();
      return updatedList;
    },
    [refreshProjectsQuietly],
  );

  const value = useMemo(
    () => ({
      tasks: activeTasks,
      projects: activeProjects,
      labels: activeLabels,
      stats,
      isLoading,
      error: isAuthenticated ? error : null,
      refreshTasks,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskStatus,
      updateTaskStatus,
      bulkUpdateTasks,
      clearError,
    }),
    [
      activeTasks,
      activeProjects,
      activeLabels,
      stats,
      isLoading,
      isAuthenticated,
      error,
      refreshTasks,
      createTask,
      updateTask,
      deleteTask,
      toggleTaskStatus,
      updateTaskStatus,
      bulkUpdateTasks,
      clearError,
    ],
  );

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function AppProviders({ children }: ProviderProps) {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <TasksProvider>{children}</TasksProvider>
      </PreferencesProvider>
    </AuthProvider>
  );
}
