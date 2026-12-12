import { useContext, useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ListTodo,
  Percent,
  RefreshCw,
} from 'lucide-react';
import { PriorityDistributionChartCard } from '../components/analytics/PriorityDistributionChartCard';
import { ProjectProductivityChartCard } from '../components/analytics/ProjectProductivityChartCard';
import { TrendChartCard } from '../components/analytics/TrendChartCard';
import { Button } from '../components/common/Button';
import { StatsCard } from '../components/dashboard/StatsCard';
import { Header } from '../components/layout/Header';
import { PreferencesContext } from '../context/contexts';
import { analyticsService } from '../services/analyticsService';
import { extractApiErrorMessage } from '../services/apiClient';
import type { AnalyticsResponse } from '../types/api';

type AnalyticsPeriod = 'weekly' | 'monthly';

function formatCompletionPercentage(value: number): string {
  if (!Number.isFinite(value)) return '0%';
  return Number.isInteger(value) ? `${value}%` : `${value.toFixed(1)}%`;
}

export function AnalyticsPage() {
  const preferencesContext = useContext(PreferencesContext);
  const isDark =
    preferencesContext?.resolvedTheme === 'dark' ||
    (typeof document !== 'undefined' &&
      document.documentElement.classList.contains('dark'));

  const [period, setPeriod] = useState<AnalyticsPeriod>('weekly');
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const request =
      period === 'weekly'
        ? analyticsService.getWeekly()
        : analyticsService.getMonthly();

    request
      .then((data) => {
        if (!active) return;
        setAnalytics(data);
        setErrorMessage(null);
      })
      .catch((error) => {
        if (!active) return;
        setErrorMessage(
          extractApiErrorMessage(error, `Failed to load ${period} analytics.`),
        );
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [period, reloadKey]);

  function handleSelectPeriod(nextPeriod: AnalyticsPeriod) {
    if (nextPeriod === period) return;
    setIsLoading(true);
    setErrorMessage(null);
    setPeriod(nextPeriod);
  }

  function handleRefresh() {
    setIsLoading(true);
    setErrorMessage(null);
    setReloadKey((prev) => prev + 1);
  }

  const isEmptyDataset =
    analytics !== null &&
    analytics.totalTasks === 0 &&
    analytics.trend.length === 0 &&
    analytics.projectCompletion.length === 0;

  return (
    <div className="space-y-6">
      <Header
        title="Analytics"
        subtitle="Track task velocity, project completion, and priority distribution."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Analytics time period"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                aria-pressed={period === 'weekly'}
                onClick={() => handleSelectPeriod('weekly')}
                className={[
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  period === 'weekly'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                ].join(' ')}
              >
                Weekly
              </button>
              <button
                type="button"
                aria-pressed={period === 'monthly'}
                onClick={() => handleSelectPeriod('monthly')}
                className={[
                  'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  period === 'monthly'
                    ? 'bg-white text-indigo-600 shadow-2xs dark:bg-slate-900 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white',
                ].join(' ')}
              >
                Monthly
              </button>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              disabled={isLoading}
            >
              <RefreshCw
                className={['h-3.5 w-3.5', isLoading ? 'animate-spin' : ''].join(' ')}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={handleRefresh}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </Button>
        </div>
      )}

      {isLoading && (
        <div aria-busy="true" aria-label="Loading analytics" className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="h-88 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
            <div className="h-88 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
          </div>
        </div>
      )}

      {!isLoading && !errorMessage && analytics && (
        <>
          <section
            aria-label="Analytics summary metrics"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            <StatsCard
              title="Total Tasks"
              value={analytics.totalTasks}
              subtitle={
                period === 'weekly' ? 'Tasks tracked this week' : 'Tasks tracked this month'
              }
              icon={ListTodo}
              tone="indigo"
            />
            <StatsCard
              title="Completed Tasks"
              value={analytics.completedTasks}
              subtitle="Finished within selected period"
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatsCard
              title="Overdue Tasks"
              value={analytics.overdueTasks}
              subtitle={
                analytics.overdueTasks > 0
                  ? 'Past due date and still open'
                  : 'All active deadlines on track'
              }
              icon={AlertTriangle}
              tone="rose"
            />
            <StatsCard
              title="Completion Rate"
              value={formatCompletionPercentage(analytics.completionPercentage)}
              subtitle="Completed share of period tasks"
              icon={Percent}
              tone="amber"
            />
          </section>

          {isEmptyDataset ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-14 text-center dark:border-slate-700 dark:bg-slate-900/70">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <BarChart3 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                No analytics data yet for this {period === 'weekly' ? 'week' : 'month'}
              </h2>
              <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                Create and complete tasks across projects to unlock productivity trends and priority breakdowns.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <TrendChartCard
                  data={analytics.trend}
                  period={period}
                  isDark={isDark}
                />
                <ProjectProductivityChartCard
                  data={analytics.projectCompletion}
                  isDark={isDark}
                />
              </div>

              <PriorityDistributionChartCard
                distribution={analytics.priorityDistribution}
                isDark={isDark}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
