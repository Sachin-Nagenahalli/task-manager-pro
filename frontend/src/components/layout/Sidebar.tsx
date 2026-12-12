import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  Calendar,
  CalendarClock,
  CheckSquare,
  Flame,
  FolderKanban,
  Inbox,
  Kanban,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Settings,
  Sun,
  Tag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useTasks } from '../../hooks/useTasks';

export interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, logout } = useAuth();
  const { stats } = useTasks();

  const navSections: NavSection[] = [
    {
      title: 'Workspace',
      items: [
        { to: '/', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/inbox', label: 'Inbox', icon: Inbox },
        { to: '/tasks', label: 'My Tasks', icon: ListTodo, badge: stats.pending },
        { to: '/today', label: 'Today', icon: Sun },
        { to: '/upcoming', label: 'Upcoming', icon: CalendarClock },
      ],
    },
    {
      title: 'Plan & Organize',
      items: [
        { to: '/calendar', label: 'Calendar', icon: Calendar },
        { to: '/kanban', label: 'Kanban', icon: Kanban },
        { to: '/projects', label: 'Projects', icon: FolderKanban },
        { to: '/labels', label: 'Labels', icon: Tag },
      ],
    },
    {
      title: 'Insights & Account',
      items: [
        { to: '/habits', label: 'Habits', icon: Flame },
        { to: '/analytics', label: 'Analytics', icon: BarChart3 },
        { to: '/notifications', label: 'Notifications', icon: Bell },
        { to: '/profile', label: 'Profile', icon: UserIcon },
        { to: '/settings', label: 'Settings', icon: Settings },
      ],
    },
  ];

  const initials = (user?.name ?? 'User')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <>
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-900/45 backdrop-blur-xs lg:hidden"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out',
          'dark:border-slate-800 dark:bg-slate-900',
          'lg:static lg:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full',
        ].join(' ')}
      >
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-100 px-5 dark:border-slate-800">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-2.5 text-slate-900 dark:text-white"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
              <CheckSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight">TaskFlow</span>
              <span className="block text-[11px] font-medium text-slate-400">
                Task Manager Pro
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Sidebar links">
          {navSections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="mb-1.5 px-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                {section.title}
              </p>
              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onClose}
                    className={({ isActive }) =>
                      [
                        'group flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition-colors duration-150',
                        isActive
                          ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-3">
                          <Icon
                            className={[
                              'h-4 w-4 shrink-0 transition-colors',
                              isActive
                                ? 'text-indigo-600 dark:text-indigo-400'
                                : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200',
                            ].join(' ')}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </span>
                        {typeof item.badge === 'number' && item.badge > 0 && (
                          <span
                            className={[
                              'rounded-full px-2 py-0.5 text-xs font-semibold',
                              isActive
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
                            ].join(' ')}
                          >
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* User Footer */}
        <div className="shrink-0 border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-800/70">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {user?.name}
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {user?.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-2 focus-visible:outline-rose-500 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
