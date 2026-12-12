import { useCallback, useContext, useEffect, useId, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarDays,
  Columns3,
  List,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { Header } from '../components/layout/Header';
import { PreferencesContext } from '../context/contexts';
import { extractApiErrorMessage } from '../services/apiClient';
import { settingsService } from '../services/settingsService';
import type {
  PreferencesRequest,
  PreferencesResponse,
  ThemeMode,
} from '../types/api';

const DEFAULT_PREFERENCES: PreferencesResponse = {
  theme: 'LIGHT',
  emailNotifications: true,
  pushReminders: true,
  overdueAlerts: true,
  dailyDigest: false,
  defaultView: 'LIST',
};

const THEME_OPTIONS: {
  value: ThemeMode;
  label: string;
  description: string;
  icon: typeof Sun;
}[] = [
  {
    value: 'LIGHT',
    label: 'Light',
    description: 'Clean bright SaaS workspace (Default)',
    icon: Sun,
  },
  {
    value: 'DARK',
    label: 'Dark',
    description: 'Low-glare slate surface for night work',
    icon: Moon,
  },
  {
    value: 'SYSTEM',
    label: 'System',
    description: 'Automatically match your OS setting',
    icon: Monitor,
  },
];

const DEFAULT_VIEW_OPTIONS: {
  value: 'LIST' | 'KANBAN' | 'CALENDAR';
  label: string;
  description: string;
  icon: typeof List;
}[] = [
  {
    value: 'LIST',
    label: 'List',
    description: 'Structured rows with inline filters',
    icon: List,
  },
  {
    value: 'KANBAN',
    label: 'Kanban',
    description: 'Drag-and-drop workflow columns',
    icon: Columns3,
  },
  {
    value: 'CALENDAR',
    label: 'Calendar',
    description: 'Month and week deadline view',
    icon: CalendarDays,
  },
];

interface NotificationToggleConfig {
  key: 'emailNotifications' | 'pushReminders' | 'overdueAlerts' | 'dailyDigest';
  label: string;
  description: string;
}

const NOTIFICATION_TOGGLES: NotificationToggleConfig[] = [
  {
    key: 'emailNotifications',
    label: 'Email notifications',
    description: 'Receive email updates for important workspace activity.',
  },
  {
    key: 'pushReminders',
    label: 'Push reminders',
    description: 'Get timely reminders before scheduled task due times.',
  },
  {
    key: 'overdueAlerts',
    label: 'Overdue alerts',
    description: 'Highlight and notify when tasks pass their due date.',
  },
  {
    key: 'dailyDigest',
    label: 'Daily digest',
    description: 'Receive a morning summary of today’s tasks and habits.',
  },
];

function applyDocumentTheme(theme: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = theme === 'DARK' || (theme === 'SYSTEM' && prefersDark);
  document.documentElement.classList.toggle('dark', isDark);
}

export function SettingsPage() {
  const preferencesContext = useContext(PreferencesContext);
  const defaultViewSelectId = useId();

  const [preferences, setPreferences] = useState<PreferencesResponse>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadPreferences = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const loaded = await settingsService.getPreferences();
      const normalized: PreferencesResponse = {
        ...DEFAULT_PREFERENCES,
        ...loaded,
        defaultView: (loaded.defaultView || 'LIST').toUpperCase(),
      };
      setPreferences(normalized);
      applyDocumentTheme(normalized.theme);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load preferences.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    settingsService
      .getPreferences()
      .then((loaded) => {
        if (!active) return;
        const normalized: PreferencesResponse = {
          ...DEFAULT_PREFERENCES,
          ...loaded,
          defaultView: (loaded.defaultView || 'LIST').toUpperCase(),
        };
        setPreferences(normalized);
        applyDocumentTheme(normalized.theme);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load preferences.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function persistPreferences(
    updates: PreferencesRequest,
    successText = 'Preferences saved.',
  ) {
    const previous = preferences;
    const optimistic: PreferencesResponse = {
      ...preferences,
      ...updates,
      defaultView: (updates.defaultView ?? preferences.defaultView).toUpperCase(),
    };

    setPreferences(optimistic);
    if (updates.theme) {
      applyDocumentTheme(updates.theme);
    }
    setIsSaving(true);
    setError(null);

    try {
      const saved = await settingsService.updatePreferences(updates);
      const normalized: PreferencesResponse = {
        ...DEFAULT_PREFERENCES,
        ...saved,
        defaultView: (saved.defaultView || 'LIST').toUpperCase(),
      };
      setPreferences(normalized);
      applyDocumentTheme(normalized.theme);
      setStatusMessage(successText);

      if (preferencesContext?.refreshPreferences) {
        void preferencesContext.refreshPreferences();
      }
    } catch (err) {
      setPreferences(previous);
      applyDocumentTheme(previous.theme);
      setError(extractApiErrorMessage(err, 'Failed to update preferences.'));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Settings"
        subtitle="Customize theme appearance, default workspace view, and notification preferences."
        actions={
          <Button
            variant="ghost"
            size="sm"
            disabled={isLoading || isSaving}
            onClick={() => void persistPreferences(DEFAULT_PREFERENCES, 'Preferences reset to defaults.')}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset defaults</span>
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void loadPreferences()}>
            Retry
          </Button>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-300 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {isLoading ? (
        <div aria-busy="true" aria-label="Loading settings" className="space-y-4">
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-40 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <>
          {/* Theme Preferences */}
          <section
            aria-labelledby="theme-settings-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2
                  id="theme-settings-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Theme Preferences
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Choose how TaskFlow appears across your workspace.
                </p>
              </div>
              {isSaving && (
                <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  Saving...
                </span>
              )}
            </div>

            <fieldset className="mt-4" disabled={isSaving}>
              <legend className="sr-only">Select color theme</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {THEME_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = preferences.theme === option.value;
                  return (
                    <label
                      key={option.value}
                      className={[
                        'flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-all',
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800',
                      ].join(' ')}
                    >
                      <input
                        type="radio"
                        name="theme"
                        value={option.value}
                        checked={isSelected}
                        onChange={() =>
                          void persistPreferences(
                            { theme: option.value },
                            `Theme updated to ${option.label}.`,
                          )
                        }
                        className="sr-only"
                      />
                      <div
                        className={[
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
                        ].join(' ')}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          {option.description}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </section>

          {/* Default View Preferences */}
          <section
            aria-labelledby="default-view-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2
                  id="default-view-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Default Workspace View
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Select which task layout opens by default when viewing your tasks.
                </p>
              </div>

              <div className="w-full sm:w-56">
                <label htmlFor={defaultViewSelectId} className="sr-only">
                  Default task view
                </label>
                <select
                  id={defaultViewSelectId}
                  value={preferences.defaultView}
                  disabled={isSaving}
                  onChange={(event) =>
                    void persistPreferences(
                      { defaultView: event.target.value },
                      `Default view updated to ${event.target.value}.`,
                    )
                  }
                  className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {DEFAULT_VIEW_OPTIONS.map((view) => (
                    <option key={view.value} value={view.value}>
                      {view.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {DEFAULT_VIEW_OPTIONS.map((view) => {
                const Icon = view.icon;
                const isSelected = preferences.defaultView === view.value;
                return (
                  <button
                    key={view.value}
                    type="button"
                    disabled={isSaving}
                    onClick={() =>
                      void persistPreferences(
                        { defaultView: view.value },
                        `Default view updated to ${view.label}.`,
                      )
                    }
                    className={[
                      'flex items-start gap-3 rounded-xl border p-4 text-left transition-all cursor-pointer',
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600 dark:border-indigo-400 dark:bg-indigo-950/40'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800',
                    ].join(' ')}
                  >
                    <div
                      className={[
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-300',
                      ].join(' ')}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div>
                      <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                        {view.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                        {view.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Notification Preferences */}
          <section
            aria-labelledby="notification-settings-heading"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-300">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="notification-settings-heading"
                  className="text-base font-semibold text-slate-900 dark:text-white"
                >
                  Notification Preferences
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Control how and when TaskFlow notifies you about deadlines and summaries.
                </p>
              </div>
            </div>

            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              {NOTIFICATION_TOGGLES.map((toggle) => {
                const checked = preferences[toggle.key];
                return (
                  <div
                    key={toggle.key}
                    className="flex items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {toggle.label}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {toggle.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={checked}
                      aria-label={toggle.label}
                      disabled={isSaving}
                      onClick={() =>
                        void persistPreferences(
                          { [toggle.key]: !checked },
                          `${toggle.label} ${!checked ? 'enabled' : 'disabled'}.`,
                        )
                      }
                      className={[
                        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:opacity-50',
                        checked
                          ? 'bg-indigo-600 dark:bg-indigo-500'
                          : 'bg-slate-200 dark:bg-slate-700',
                      ].join(' ')}
                    >
                      <span
                        className={[
                          'pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition duration-200',
                          checked ? 'translate-x-5' : 'translate-x-0',
                        ].join(' ')}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
