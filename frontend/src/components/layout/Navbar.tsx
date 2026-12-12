import { Link, useLocation } from 'react-router-dom';
import { Bell, Menu, Plus } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { Button } from '../common/Button';

export interface NavbarProps {
  onOpenSidebar: () => void;
  onQuickCreateTask: () => void;
}

const ROUTE_LABELS: Record<string, string> = {
  '/': 'Dashboard',
  '/inbox': 'Inbox',
  '/tasks': 'My Tasks',
  '/today': 'Today',
  '/upcoming': 'Upcoming',
  '/calendar': 'Calendar',
  '/projects': 'Projects',
  '/kanban': 'Kanban',
  '/labels': 'Labels',
  '/habits': 'Habits',
  '/analytics': 'Analytics',
  '/notifications': 'Notifications',
  '/profile': 'Profile',
  '/settings': 'Settings',
};

export function Navbar({ onOpenSidebar, onQuickCreateTask }: NavbarProps) {
  const { user } = useAuth();
  const location = useLocation();
  const currentTitle = ROUTE_LABELS[location.pathname] ?? 'Workspace';

  const initials = (user?.name ?? 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 text-sm">
          <span className="hidden text-slate-400 sm:inline">TaskFlow</span>
          <span className="hidden text-slate-300 dark:text-slate-700 sm:inline">/</span>
          <span className="font-semibold text-slate-900 dark:text-white">
            {currentTitle}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button size="sm" onClick={onQuickCreateTask}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>New Task</span>
        </Button>

        <Link
          to="/notifications"
          aria-label="View notifications"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
        </Link>

        <Link
          to="/profile"
          aria-label={`View profile for ${user?.name ?? 'current user'}`}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 transition-transform hover:scale-105 dark:bg-indigo-950 dark:text-indigo-300 dark:ring-indigo-800"
        >
          {initials}
        </Link>
      </div>
    </header>
  );
}
