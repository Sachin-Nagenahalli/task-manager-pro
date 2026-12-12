import type { TaskCategory, TaskPriority, TaskSortBy } from './task';

export type ThemePreference = 'light' | 'dark' | 'system';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  bio: string;
  createdAt: string;
}

export interface StoredUserRecord extends User {
  /** Demo-only password stored locally for simulated login/register flows. */
  password: string;
}

export interface UserPreferences {
  theme: ThemePreference;
  defaultPriority: TaskPriority;
  defaultCategory: TaskCategory;
  defaultSort: TaskSortBy;
  showCompletedOnDashboard: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role?: string;
}
