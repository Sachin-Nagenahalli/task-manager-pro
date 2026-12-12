// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { notificationService } from '../../services/notificationService';
import type { NotificationResponse } from '../../types/api';

vi.mock('../../services/notificationService', () => ({
  notificationService: {
    getNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    deleteNotification: vi.fn(),
  },
}));

const mockedService = vi.mocked(notificationService);

const SAMPLE_NOTIFICATIONS: NotificationResponse[] = [
  {
    id: 1,
    taskId: 42,
    title: 'Upcoming deadline',
    message: 'Finish API integration review today at 5:00 PM.',
    type: 'REMINDER',
    read: false,
    createdAt: '2026-12-12T10:00:00Z',
  },
  {
    id: 2,
    taskId: 43,
    title: 'Overdue task alert',
    message: 'Submit sprint retrospective notes is overdue.',
    type: 'OVERDUE',
    read: false,
    createdAt: '2026-12-11T16:00:00Z',
  },
  {
    id: 3,
    taskId: null,
    title: '7-day streak unlocked',
    message: 'You completed your daily focus habit for 7 days straight.',
    type: 'ACHIEVEMENT',
    read: true,
    createdAt: '2026-12-10T09:00:00Z',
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
    };
  }
});

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

describe('NotificationsPage', () => {
  it('renders notifications with unread badge and type labels after loading', async () => {
    mockedService.getNotifications.mockResolvedValueOnce(SAMPLE_NOTIFICATIONS);

    render(<NotificationsPage />);

    expect(screen.getByLabelText('Loading notifications')).toBeInTheDocument();

    expect(await screen.findByText('Upcoming deadline')).toBeInTheDocument();
    expect(screen.getByText('Overdue task alert')).toBeInTheDocument();
    expect(screen.getByText('7-day streak unlocked')).toBeInTheDocument();
    expect(screen.getByTestId('unread-badge')).toHaveTextContent('2');
    expect(screen.getByText('Reminder')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByText('Achievement')).toBeInTheDocument();
  });

  it('filters notifications by Unread and All tabs', async () => {
    mockedService.getNotifications.mockResolvedValueOnce(SAMPLE_NOTIFICATIONS);

    render(<NotificationsPage />);
    await screen.findByText('Upcoming deadline');

    fireEvent.click(screen.getByRole('tab', { name: /Unread/i }));

    expect(screen.getByText('Upcoming deadline')).toBeInTheDocument();
    expect(screen.getByText('Overdue task alert')).toBeInTheDocument();
    expect(screen.queryByText('7-day streak unlocked')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: /All/i }));
    expect(screen.getByText('7-day streak unlocked')).toBeInTheDocument();
  });

  it('marks individual notification as read and marks all as read', async () => {
    mockedService.getNotifications.mockResolvedValueOnce(SAMPLE_NOTIFICATIONS);
    mockedService.markAsRead.mockResolvedValueOnce({
      ...SAMPLE_NOTIFICATIONS[0],
      read: true,
    });
    mockedService.markAllAsRead.mockResolvedValueOnce(undefined);

    render(<NotificationsPage />);
    await screen.findByText('Upcoming deadline');

    const markButtons = screen.getAllByRole('button', { name: /Mark as read/i });
    fireEvent.click(markButtons[0]);

    await waitFor(() => {
      expect(mockedService.markAsRead).toHaveBeenCalledWith(1);
      expect(screen.getByTestId('unread-badge')).toHaveTextContent('1');
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark all as read/i }));

    await waitFor(() => {
      expect(mockedService.markAllAsRead).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('unread-badge')).toHaveTextContent('0');
    });
  });

  it('confirms and deletes a notification', async () => {
    mockedService.getNotifications.mockResolvedValueOnce(SAMPLE_NOTIFICATIONS);
    mockedService.deleteNotification.mockResolvedValueOnce(undefined);

    render(<NotificationsPage />);
    await screen.findByText('Upcoming deadline');

    fireEvent.click(
      screen.getByRole('button', { name: 'Delete notification Upcoming deadline' }),
    );

    expect(screen.getByText('Delete notification?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete notification' }));

    await waitFor(() => {
      expect(mockedService.deleteNotification).toHaveBeenCalledWith(1);
      expect(screen.queryByText('Upcoming deadline')).not.toBeInTheDocument();
    });
  });

  it('displays error banner when loading notifications fails and empty state when empty', async () => {
    mockedService.getNotifications
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([]);

    render(<NotificationsPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Network error');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('No notifications yet')).toBeInTheDocument();
  });
});
