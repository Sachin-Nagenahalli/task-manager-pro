import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';
import { RecentTasks } from '../components/dashboard/RecentTasks';
import { StatsCard } from '../components/dashboard/StatsCard';
import { Header } from '../components/layout/Header';
import { TaskForm } from '../components/tasks/TaskForm';
import { useAuth } from '../hooks/useAuth';
import { useTasks } from '../hooks/useTasks';
import { apiClient, extractApiErrorMessage } from '../services/apiClient';
import type {
  DashboardSummaryResponse,
  ProductivityPoint,
  TaskRequest,
} from '../types/api';
import { formatDisplayDate } from '../utils/dateUtils';

const PRIORITY_BADGES: { key: string; label: string; colorClass: string }[] = [
  { key: 'URGENT', label: 'Urgent', colorClass: 'bg-rose-500' },
  { key: 'HIGH', label: 'High', colorClass: 'bg-amber-500' },
  { key: 'MEDIUM', label: 'Medium', colorClass: 'bg-indigo-500' },
  { key: 'LOW', label: 'Low', colorClass: 'bg-slate-400' },
];

export function DashboardPage() {
  const { user } = useAuth();
  const { createTask, toggleTaskStatus, projects, labels } = useTasks();

  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [productivity, setProductivity] = useState<ProductivityPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [summaryRes, productivityRes] = await Promise.all([
        apiClient.get<DashboardSummaryResponse>('/dashboard/summary'),
        apiClient.get<ProductivityPoint[]>('/dashboard/productivity'),
      ]);
      setSummary(summaryRes.data);
      setProductivity(productivityRes.data);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load dashboard summary.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiClient.get<DashboardSummaryResponse>('/dashboard/summary'),
      apiClient.get<ProductivityPoint[]>('/dashboard/productivity'),
    ])
      .then(([summaryRes, productivityRes]) => {
        if (cancelled) return;
        setSummary(summaryRes.data);
        setProductivity(productivityRes.data);
        setError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(extractApiErrorMessage(err, 'Unable to load dashboard summary.'));
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function showNotice(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 3500);
  }

  async function handleCreateTask(data: TaskRequest) {
    await createTask(data);
    setIsCreateOpen(false);
    showNotice('Task created successfully.');
    await loadDashboard();
  }

  async function handleToggleTask(id: number) {
    try {
      await toggleTaskStatus(id);
      showNotice('Task status updated.');
      await loadDashboard();
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Failed to update task status.'));
    }
  }

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <div className="space-y-6">
      <Header
        title={`Welcome back, ${firstName}`}
        subtitle="Here is an overview of your tasks, deadlines, project progress, and recent activity."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void loadDashboard()}
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
            <Link
              to="/tasks"
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-2xs transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Manage tasks
            </Link>
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add task</span>
            </Button>
          </>
        }
      />

      {notice && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <span>{error}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            Try again
          </Button>
        </div>
      )}

      {isLoading && !summary ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading dashboard">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {[1, 2, 3, 4, 5].map((item) => (
              <div
                key={item}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7" />
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-5" />
          </div>
        </div>
      ) : (
        summary && (
          <>
            {/* Primary KPI Grid */}
            <section
              aria-label="Task metrics"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
            >
              <StatsCard
                title="Total Tasks"
                value={summary.totalTasks}
                subtitle="Across all projects & inbox"
                icon={ListTodo}
                tone="indigo"
              />
              <StatsCard
                title="Completed"
                value={summary.completedTasks}
                subtitle={`${summary.completionRate}% completion rate`}
                icon={CheckCircle2}
                tone="emerald"
              />
              <StatsCard
                title="Pending"
                value={summary.pendingTasks}
                subtitle="Active open deliverables"
                icon={Clock}
                tone="amber"
              />
              <StatsCard
                title="Overdue"
                value={summary.overdueTasks}
                subtitle={
                  summary.overdueTasks > 0
                    ? 'Needs immediate attention'
                    : 'All deadlines on track'
                }
                icon={AlertTriangle}
                tone="rose"
              />
              <StatsCard
                title="Due Today"
                value={summary.todayTasks}
                subtitle="Scheduled for today"
                icon={CalendarClock}
                tone="indigo"
              />
            </section>

            {/* Productivity Chart + Completion & Priority Summary */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section
                aria-labelledby="productivity-chart-heading"
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-7"
              >
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h2
                      id="productivity-chart-heading"
                      className="text-base font-semibold text-slate-900 dark:text-white"
                    >
                      7-Day Productivity Trend
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tasks created vs. completed over the past week
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>

                {productivity.length === 0 ? (
                  <div className="flex h-60 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    No productivity activity recorded yet.
                  </div>
                ) : (
                  <div className="h-64 w-full min-w-0">
                    <ResponsiveContainer width="100%" height={250}>
                      <BarChart
                        data={productivity}
                        margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          stroke="#e2e8f0"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fontSize: 12, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 12, fill: '#64748b' }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '0.75rem',
                            borderColor: '#e2e8f0',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar
                          dataKey="created"
                          name="Created"
                          fill="#6366f1"
                          radius={[6, 6, 0, 0]}
                        />
                        <Bar
                          dataKey="completed"
                          name="Completed"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section
                aria-labelledby="completion-summary-heading"
                className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6 lg:col-span-5"
              >
                <div>
                  <h2
                    id="completion-summary-heading"
                    className="text-base font-semibold text-slate-900 dark:text-white"
                  >
                    Completion &amp; Priority Mix
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Overall completion rate and workload distribution
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      Overall completion
                    </span>
                    <span className="text-2xl font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
                      {summary.completionRate}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={summary.completionRate}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Task completion percentage"
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300 dark:bg-indigo-400"
                      style={{ width: `${summary.completionRate}%` }}
                    />
                  </div>
                  <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                    {summary.completedTasks} of {summary.totalTasks} tasks completed
                  </p>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                    Priority distribution
                  </h3>
                  <div className="space-y-2.5">
                    {PRIORITY_BADGES.map((item) => {
                      const count = summary.priorityDistribution?.[item.key] ?? 0;
                      const pct =
                        summary.totalTasks > 0
                          ? Math.round((count / summary.totalTasks) * 100)
                          : 0;
                      return (
                        <div key={item.key} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {item.label}
                            </span>
                            <span className="text-slate-500 tabular-nums dark:text-slate-400">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${item.colorClass}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>

            {/* Upcoming Deadlines + Project Progress + Recent Activity */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <RecentTasks
                  tasks={summary.upcomingDeadlines}
                  onToggleStatus={handleToggleTask}
                  onCreateTask={() => setIsCreateOpen(true)}
                  title="Upcoming Deadlines"
                  subtitle="Next scheduled deliverables across your workspace"
                />
              </div>

              <div className="space-y-6 lg:col-span-6">
                {/* Project Progress */}
                <section
                  aria-labelledby="project-progress-heading"
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
                >
                  <div className="mb-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2">
                      <FolderKanban
                        className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                      <h2
                        id="project-progress-heading"
                        className="text-base font-semibold text-slate-900 dark:text-white"
                      >
                        Project Progress
                      </h2>
                    </div>
                    <Link
                      to="/projects"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
                    >
                      All projects
                    </Link>
                  </div>

                  {summary.projectProgress.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      No active projects yet. Create a project to track milestone progress.
                    </p>
                  ) : (
                    <ul className="space-y-3.5">
                      {summary.projectProgress.map((project) => (
                        <li key={project.id} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: project.color }}
                                aria-hidden="true"
                              />
                              <span className="truncate">{project.name}</span>
                            </span>
                            <span className="shrink-0 text-slate-500 tabular-nums dark:text-slate-400">
                              {project.completedTasks}/{project.totalTasks} (
                              {project.progressPercentage}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${project.progressPercentage}%`,
                                backgroundColor: project.color,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Recent Activity */}
                <section
                  aria-labelledby="recent-activity-heading"
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
                >
                  <div className="mb-4 flex items-center gap-2">
                    <Activity
                      className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    <h2
                      id="recent-activity-heading"
                      className="text-base font-semibold text-slate-900 dark:text-white"
                    >
                      Recent Activity
                    </h2>
                  </div>

                  {summary.recentActivity.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Recent workspace updates will appear here.
                    </p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {summary.recentActivity.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                              {item.description}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400 uppercase tracking-wide">
                              {item.entityType} · {item.action}
                            </p>
                          </div>
                          <span className="shrink-0 text-[11px] text-slate-400">
                            {formatDisplayDate(item.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          </>
        )
      )}

      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Create New Task"
        description="Fill in the details below to add a task to your workspace."
      >
        <TaskForm
          projects={projects}
          labels={labels}
          onSubmit={handleCreateTask}
          onCancel={() => setIsCreateOpen(false)}
        />
      </Modal>
    </div>
  );
}
