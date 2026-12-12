// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SettingsPage } from '../../pages/SettingsPage';
import { settingsService } from '../../services/settingsService';
import type { PreferencesResponse } from '../../types/api';

vi.mock('../../services/settingsService', () => ({
  settingsService: {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
    changePassword: vi.fn(),
    getPreferences: vi.fn(),
    updatePreferences: vi.fn(),
  },
}));

const mockedSettingsService = vi.mocked(settingsService);

const BASE_PREFERENCES: PreferencesResponse = {
  theme: 'LIGHT',
  emailNotifications: true,
  pushReminders: true,
  overdueAlerts: true,
  dailyDigest: false,
  defaultView: 'LIST',
};

beforeEach(() => {
  vi.clearAllMocks();
  document.documentElement.classList.remove('dark');
});

afterEach(() => {
  cleanup();
});

describe('SettingsPage', () => {
  it('loads and displays preferences and omits legacy LocalStorage task controls', async () => {
    mockedSettingsService.getPreferences.mockResolvedValueOnce(BASE_PREFERENCES);

    render(<SettingsPage />);

    expect(screen.getByLabelText('Loading settings')).toBeInTheDocument();

    expect(await screen.findByText('Theme Preferences')).toBeInTheDocument();
    expect(screen.getByLabelText('Default task view')).toHaveValue('LIST');
    expect(screen.getByRole('switch', { name: 'Email notifications' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('switch', { name: 'Daily digest' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.queryByText(/Clear all task data/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Restore sample tasks/i)).not.toBeInTheDocument();
  });

  it('updates theme preference and applies dark class to document root', async () => {
    mockedSettingsService.getPreferences.mockResolvedValueOnce(BASE_PREFERENCES);
    mockedSettingsService.updatePreferences.mockResolvedValueOnce({
      ...BASE_PREFERENCES,
      theme: 'DARK',
    });

    render(<SettingsPage />);
    await screen.findByText('Theme Preferences');

    const darkRadio = screen.getByRole('radio', { name: /Dark/i });
    fireEvent.click(darkRadio);

    await waitFor(() => {
      expect(mockedSettingsService.updatePreferences).toHaveBeenCalledWith({
        theme: 'DARK',
      });
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(screen.getByRole('status')).toHaveTextContent('Theme updated to Dark.');
    });
  });

  it('updates default view and notification toggles', async () => {
    mockedSettingsService.getPreferences.mockResolvedValueOnce(BASE_PREFERENCES);
    mockedSettingsService.updatePreferences
      .mockResolvedValueOnce({
        ...BASE_PREFERENCES,
        defaultView: 'KANBAN',
      })
      .mockResolvedValueOnce({
        ...BASE_PREFERENCES,
        defaultView: 'KANBAN',
        dailyDigest: true,
      });

    render(<SettingsPage />);
    await screen.findByText('Default Workspace View');

    fireEvent.change(screen.getByLabelText('Default task view'), {
      target: { value: 'KANBAN' },
    });

    await waitFor(() => {
      expect(mockedSettingsService.updatePreferences).toHaveBeenCalledWith({
        defaultView: 'KANBAN',
      });
    });

    const digestSwitch = screen.getByRole('switch', { name: 'Daily digest' });
    fireEvent.click(digestSwitch);

    await waitFor(() => {
      expect(mockedSettingsService.updatePreferences).toHaveBeenCalledWith({
        dailyDigest: true,
      });
      expect(digestSwitch).toHaveAttribute('aria-checked', 'true');
    });
  });

  it('shows error banner if loading or saving preferences fails', async () => {
    mockedSettingsService.getPreferences
      .mockRejectedValueOnce(new Error('Preferences unavailable'))
      .mockResolvedValueOnce(BASE_PREFERENCES);

    render(<SettingsPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Preferences unavailable');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Theme Preferences')).toBeInTheDocument();
  });
});
