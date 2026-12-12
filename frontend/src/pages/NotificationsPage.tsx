import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Info,
  RefreshCw,
  Trash2,
  Trophy,
} from 'lucide-react';
import { Button } from '../components/common/Button';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { Header } from '../components/layout/Header';
import { extractApiErrorMessage } from '../services/apiClient';
import { notificationService } from '../services/notificationService';
import type { NotificationResponse, NotificationType } from '../types/api';

type FilterTab = 'all' | 'unread';

interface TypeStyleConfig {
  label: string;
  icon: typeof Bell;
  iconBgClass: string;
  badgeClass: string;
}

const TYPE_STYLE_MAP: Record<NotificationType, TypeStyleConfig> = {
  REMINDER: {
    label: 'Reminder',
    icon: Bell,
    iconBgClass:
      'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-900/60',
  },
  OVERDUE: {
    label: 'Overdue',
    icon: AlertTriangle,
    iconBgClass:
      'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60',
  },
  SYSTEM: {
    label: 'System',
    icon: Info,
    iconBgClass:
      'bg-sky-100 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60',
  },
  ACHIEVEMENT: {
    label: 'Achievement',
    icon: Trophy,
    iconBgClass:
      'bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
  },
};

function formatNotificationTime(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(parsed);
}

export function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationResponse[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<NotificationResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const showSuccess = useCallback((message: string) => {
    setSuccessMessage(message);
  }, []);

  const fetchNotifications = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to load notifications.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    notificationService
      .getNotifications()
      .then((data) => {
        if (!active) return;
        setNotifications(data);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiErrorMessage(err, 'Failed to load notifications.'));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((item) => !item.read);
    }
    return notifications;
  }, [notifications, filter]);

  async function handleMarkAsRead(notification: NotificationResponse) {
    if (notification.read) return;
    setPendingActionId(notification.id);
    setError(null);
    try {
      const updated = await notificationService.markAsRead(notification.id);
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? updated : item)),
      );
      showSuccess('Notification marked as read.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to mark notification as read.'));
    } finally {
      setPendingActionId(null);
    }
  }

  async function handleMarkAllAsRead() {
    if (unreadCount === 0) return;
    setIsMarkingAll(true);
    setError(null);
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      showSuccess('All notifications marked as read.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to mark all notifications as read.'));
    } finally {
      setIsMarkingAll(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setError(null);
    try {
      await notificationService.deleteNotification(deleteTarget.id);
      setNotifications((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setDeleteTarget(null);
      showSuccess('Notification deleted.');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to delete notification.'));
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Header
        title="Notifications"
        subtitle="Stay up to date with reminders, overdue alerts, and milestone achievements."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void fetchNotifications()}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Button
              size="sm"
              onClick={() => void handleMarkAllAsRead()}
              disabled={unreadCount === 0 || isMarkingAll || isLoading}
            >
              <CheckCheck className="h-4 w-4" aria-hidden="true" />
              <span>{isMarkingAll ? 'Marking...' : 'Mark all as read'}</span>
            </Button>
          </>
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
          <Button variant="ghost" size="sm" onClick={() => void fetchNotifications()}>
            Retry
          </Button>
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-xs font-semibold text-emerald-700 underline hover:text-emerald-900 dark:text-emerald-300 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter tabs + unread summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2" role="tablist" aria-label="Filter notifications">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            onClick={() => setFilter('all')}
            className={[
              'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer',
              filter === 'all'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
            ].join(' ')}
          >
            <span>All</span>
            <span
              className={[
                'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                filter === 'all'
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              ].join(' ')}
            >
              {notifications.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filter === 'unread'}
            onClick={() => setFilter('unread')}
            className={[
              'inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer',
              filter === 'unread'
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
            ].join(' ')}
          >
            <span>Unread</span>
            <span
              data-testid="unread-badge"
              className={[
                'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                filter === 'unread'
                  ? 'bg-indigo-500 text-white'
                  : unreadCount > 0
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
              ].join(' ')}
            >
              {unreadCount}
            </span>
          </button>
        </div>

        <p className="px-2 text-xs text-slate-500 dark:text-slate-400">
          {unreadCount === 0
            ? 'All caught up'
            : `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
        </p>
      </div>

      {/* Notifications List */}
      {isLoading ? (
        <div
          aria-busy="true"
          aria-label="Loading notifications"
          className="space-y-3"
        >
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
            <BellOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
          </h2>
          <p className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {filter === 'unread'
              ? 'You have read all of your current alerts. Switch to All to review past updates.'
              : 'Task reminders, overdue alerts, and achievements will appear here.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-3" aria-label="Notifications list">
          {filteredNotifications.map((notification) => {
            const typeConfig = TYPE_STYLE_MAP[notification.type] ?? TYPE_STYLE_MAP.SYSTEM;
            const TypeIcon = typeConfig.icon;
            const isBusy = pendingActionId === notification.id;

            return (
              <li
                key={notification.id}
                className={[
                  'rounded-2xl border p-4 transition-colors sm:p-5',
                  notification.read
                    ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    : 'border-indigo-200 bg-indigo-50/40 dark:border-indigo-900/60 dark:bg-indigo-950/20',
                ].join(' ')}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={[
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        typeConfig.iconBgClass,
                      ].join(' ')}
                    >
                      <TypeIcon className="h-5 w-5" aria-hidden="true" />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                          {notification.title}
                        </h3>
                        <span
                          className={[
                            'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium',
                            typeConfig.badgeClass,
                          ].join(' ')}
                        >
                          {typeConfig.label}
                        </span>
                        {!notification.read && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                            <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                            Unread
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-slate-600 dark:text-slate-300">
                        {notification.message}
                      </p>

                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {formatNotificationTime(notification.createdAt)}
                        {notification.taskId !== null && ` • Task #${notification.taskId}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-end gap-2">
                    {!notification.read && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => void handleMarkAsRead(notification)}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isBusy ? 'Saving...' : 'Mark as read'}</span>
                      </Button>
                    )}

                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete notification ${notification.title}`}
                      onClick={() => setDeleteTarget(notification)}
                      className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Delete</span>
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        isOpen={deleteTarget !== null}
        onClose={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
        onConfirm={() => void handleConfirmDelete()}
        title="Delete notification?"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete notification"
        isLoading={isDeleting}
      />
    </div>
  );
}
