import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiError, AuthResponse } from '../types/api';

const TOKEN_STORAGE_KEYS = {
  accessToken: 'taskflow_access_token_v1',
  refreshToken: 'taskflow_refresh_token_v1',
  user: 'taskflow_user_v1',
} as const;

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEYS.accessToken);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEYS.refreshToken);
}

export function setAuthSession(auth: AuthResponse): void {
  localStorage.setItem(TOKEN_STORAGE_KEYS.accessToken, auth.accessToken);
  localStorage.setItem(TOKEN_STORAGE_KEYS.refreshToken, auth.refreshToken);
  localStorage.setItem(TOKEN_STORAGE_KEYS.user, JSON.stringify(auth.user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEYS.accessToken);
  localStorage.removeItem(TOKEN_STORAGE_KEYS.refreshToken);
  localStorage.removeItem(TOKEN_STORAGE_KEYS.user);
}

export function getStoredAuthUser<T>(): T | null {
  const raw = localStorage.getItem(TOKEN_STORAGE_KEYS.user);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function extractApiErrorMessage(error: unknown, fallback = 'An unexpected error occurred.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Partial<ApiError> | undefined;
    if (data?.fieldErrors && Object.keys(data.fieldErrors).length > 0) {
      return Object.values(data.fieldErrors).join(' ');
    }
    if (data?.message) {
      return data.message;
    }
    if (error.message) {
      return error.message;
    }
  } else if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token && !config.headers.Authorization) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearAuthSession();
    return null;
  }

  try {
    const response = await axios.post<AuthResponse>(`${API_BASE_URL}/auth/refresh`, {
      refreshToken,
    });
    setAuthSession(response.data);
    return response.data.accessToken;
  } catch {
    clearAuthSession();
    return null;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url ?? '';

    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthEndpoint) {
      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = refreshAccessToken().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return apiClient(originalRequest);
      }
      window.dispatchEvent(new CustomEvent('taskflow:auth-expired'));
    }

    return Promise.reject(error);
  },
);
