import { createContext } from 'react';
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
} from '../types/api';
import type { TaskStats } from '../types/task';
import type { LoginCredentials, RegisterPayload } from '../types/user';

export interface AuthResult {
  ok: boolean;
  error?: string;
}

export interface AuthContextValue {
  user: ApiUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (credentials: LoginCredentials) => Promise<AuthResult>;
  loginDemo: () => Promise<AuthResult>;
  register: (payload: RegisterPayload) => Promise<AuthResult>;
  logout: () => void;
  refreshProfile: () => Promise<ApiUser | null>;
  updateUser: (user: ApiUser) => void;
  clearError: () => void;
}

export interface TasksContextValue {
  tasks: TaskResponse[];
  projects: ProjectResponse[];
  labels: LabelResponse[];
  stats: TaskStats;
  isLoading: boolean;
  error: string | null;
  refreshTasks: () => Promise<void>;
  createTask: (payload: TaskRequest) => Promise<TaskResponse>;
  updateTask: (id: number, payload: TaskRequest) => Promise<TaskResponse>;
  deleteTask: (id: number) => Promise<void>;
  toggleTaskStatus: (id: number) => Promise<TaskResponse>;
  updateTaskStatus: (
    id: number,
    status: TaskStatus,
    position?: number,
  ) => Promise<TaskResponse>;
  bulkUpdateTasks: (payload: BulkTaskUpdateRequest) => Promise<TaskResponse[]>;
  clearError: () => void;
}

export interface PreferencesContextValue {
  preferences: PreferencesResponse;
  resolvedTheme: 'light' | 'dark';
  isLoading: boolean;
  error: string | null;
  updatePreferences: (updates: PreferencesRequest) => Promise<PreferencesResponse>;
  resetPreferences: () => Promise<void>;
  refreshPreferences: () => Promise<void>;
}

export const TasksContext = createContext<TasksContextValue | null>(null);
export const AuthContext = createContext<AuthContextValue | null>(null);
export const PreferencesContext = createContext<PreferencesContextValue | null>(null);
