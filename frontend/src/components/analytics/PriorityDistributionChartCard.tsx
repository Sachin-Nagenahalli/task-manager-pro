import { useMemo } from 'react';
import { PieChart as PieChartIcon } from 'lucide-react';
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export interface PriorityDistributionChartCardProps {
  distribution: Record<string, number>;
  isDark: boolean;
}

const PRIORITY_META: Record<string, { label: string; color: string }> = {
  LOW: { label: 'Low', color: '#64748b' },
  MEDIUM: { label: 'Medium', color: '#3b82f6' },
  HIGH: { label: 'High', color: '#f59e0b' },
  URGENT: { label: 'Urgent', color: '#ef4444' },
};

const ORDERED_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;

export function PriorityDistributionChartCard({
  distribution,
  isDark,
}: PriorityDistributionChartCardProps) {
  const { chartItems, totalCount } = useMemo(() => {
    const knownKeys = new Set<string>(ORDERED_PRIORITIES);
    const orderedKeys = [
      ...ORDERED_PRIORITIES,
      ...Object.keys(distribution).filter((key) => !knownKeys.has(key)),
    ];

    const items = orderedKeys.map((key) => {
      const meta = PRIORITY_META[key] ?? { label: key, color: '#8b5cf6' };
      return {
        key,
        name: meta.label,
        value: Math.max(0, Number(distribution[key] ?? 0)),
        color: meta.color,
      };
    });

    const total = items.reduce((sum, item) => sum + item.value, 0);
    return {
      chartItems: items,
      totalCount: total,
    };
  }, [distribution]);

  const nonZeroItems = useMemo(
    () => chartItems.filter((item) => item.value > 0),
    [chartItems],
  );

  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#e2e8f0',
    borderRadius: '0.75rem',
    color: isDark ? '#f8fafc' : '#0f172a',
    fontSize: '12px',
  };

  return (
    <section
      aria-labelledby="priority-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2
            id="priority-chart-heading"
            className="text-base font-semibold text-slate-900 dark:text-white"
          >
            Priority Distribution
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Task volume segmented by urgency level
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
          <PieChartIcon className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No priority distribution data available for this period.
        </div>
      ) : (
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div
            data-testid="priority-chart-container"
            className="h-64 w-full min-w-0 lg:col-span-7"
          >
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={nonZeroItems}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {nonZeroItems.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <ul className="space-y-3 lg:col-span-5" aria-label="Priority breakdown">
            {chartItems.map((item) => {
              const share =
                totalCount > 0 ? Math.round((item.value / totalCount) * 100) : 0;
              return (
                <li
                  key={item.key}
                  className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 dark:border-slate-800"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                      {item.name}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-bold text-slate-900 tabular-nums dark:text-white">
                      {item.value}
                    </span>
                    <span className="ml-1.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      ({share}%)
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
