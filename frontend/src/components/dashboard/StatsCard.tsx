import type { LucideIcon } from 'lucide-react';

export type StatsTone = 'indigo' | 'emerald' | 'amber' | 'rose';

export interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  tone?: StatsTone;
}

const TONE_CLASSES: Record<StatsTone, string> = {
  indigo:
    'bg-indigo-50 text-indigo-600 ring-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-400 dark:ring-indigo-900/60',
  emerald:
    'bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-400 dark:ring-emerald-900/60',
  amber:
    'bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-950/60 dark:text-amber-400 dark:ring-amber-900/60',
  rose: 'bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-950/60 dark:text-rose-400 dark:ring-rose-900/60',
};

export function StatsCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'indigo',
}: StatsCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all duration-150 hover:border-slate-300 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white">
            {value}
          </p>
          {subtitle && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              {subtitle}
            </p>
          )}
        </div>

        <div
          className={[
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1',
            TONE_CLASSES[tone],
          ].join(' ')}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
