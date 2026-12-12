import { useId } from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import type {
  LabelResponse,
  ProjectResponse,
  TaskPriority,
  TaskStatus,
} from '../../types/api';
import { Button } from '../common/Button';

export type StatusFilterValue = 'all' | TaskStatus | 'overdue';
export type PriorityFilterValue = 'all' | TaskPriority;
export type SortOptionValue =
  | 'createdAt:desc'
  | 'createdAt:asc'
  | 'dueDate:asc'
  | 'dueDate:desc'
  | 'priority:desc'
  | 'priority:asc'
  | 'position:asc';

export interface TaskApiFilterState {
  search: string;
  status: StatusFilterValue;
  priority: PriorityFilterValue;
  projectId: number | 'all';
  labelId: number | 'all';
  sort: SortOptionValue;
}

export interface TaskFiltersProps {
  filters: TaskApiFilterState;
  projects?: ProjectResponse[];
  labels?: LabelResponse[];
  resultCount: number;
  totalCount: number;
  onChange: (next: TaskApiFilterState) => void;
  onReset: () => void;
}

export function TaskFilters({
  filters,
  projects = [],
  labels = [],
  resultCount,
  totalCount,
  onChange,
  onReset,
}: TaskFiltersProps) {
  const searchId = useId();
  const statusId = useId();
  const priorityId = useId();
  const projectId = useId();
  const labelId = useId();
  const sortId = useId();

  const hasActiveFilters =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.projectId !== 'all' ||
    filters.labelId !== 'all';

  return (
    <div role="search" aria-label="Search and filter tasks">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Input */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor={searchId}
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Search tasks
            </label>
            <div className="relative flex items-center">
              <Search
                className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={searchId}
                type="search"
                value={filters.search}
                placeholder="Search by title or description..."
                onChange={(event) =>
                  onChange({ ...filters, search: event.target.value })
                }
                className="min-h-10 w-full rounded-xl border border-slate-300 bg-white pr-9 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="Clear search text"
                  onClick={() => onChange({ ...filters, search: '' })}
                  className="absolute right-2 inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <label
              htmlFor={statusId}
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Status
            </label>
            <select
              id={statusId}
              value={filters.status}
              onChange={(event) =>
                onChange({
                  ...filters,
                  status: event.target.value as StatusFilterValue,
                })
              }
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All statuses</option>
              <option value="BACKLOG">Backlog</option>
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="REVIEW">Review</option>
              <option value="COMPLETED">Completed</option>
              <option value="overdue">Overdue</option>
            </select>
          </div>

          {/* Priority Filter */}
          <div className="lg:col-span-2">
            <label
              htmlFor={priorityId}
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Priority
            </label>
            <select
              id={priorityId}
              value={filters.priority}
              onChange={(event) =>
                onChange({
                  ...filters,
                  priority: event.target.value as PriorityFilterValue,
                })
              }
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>

          {/* Project Filter */}
          <div className="lg:col-span-2">
            <label
              htmlFor={projectId}
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Project
            </label>
            <select
              id={projectId}
              value={filters.projectId === 'all' ? 'all' : String(filters.projectId)}
              onChange={(event) =>
                onChange({
                  ...filters,
                  projectId:
                    event.target.value === 'all' ? 'all' : Number(event.target.value),
                })
              }
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="all">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={String(project.id)}>
                  {project.name}
                </option>
              ))}
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <label
              htmlFor={sortId}
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Sort by
            </label>
            <select
              id={sortId}
              value={filters.sort}
              onChange={(event) =>
                onChange({ ...filters, sort: event.target.value as SortOptionValue })
              }
              className="min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="createdAt:desc">Newest created</option>
              <option value="createdAt:asc">Oldest created</option>
              <option value="dueDate:asc">Due date (soonest)</option>
              <option value="dueDate:desc">Due date (latest)</option>
              <option value="priority:desc">Priority (highest)</option>
              <option value="priority:asc">Priority (lowest)</option>
              <option value="position:asc">Manual order</option>
            </select>
          </div>
        </div>

        {/* Optional Label filter + Result summary */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <p>
              Showing{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {resultCount}
              </span>{' '}
              of{' '}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {totalCount}
              </span>{' '}
              tasks
            </p>

            {labels.length > 0 && (
              <div className="flex items-center gap-1.5">
                <label htmlFor={labelId} className="sr-only">
                  Filter by label
                </label>
                <select
                  id={labelId}
                  value={filters.labelId === 'all' ? 'all' : String(filters.labelId)}
                  onChange={(event) =>
                    onChange({
                      ...filters,
                      labelId:
                        event.target.value === 'all'
                          ? 'all'
                          : Number(event.target.value),
                    })
                  }
                  className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 focus-visible:outline-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <option value="all">All labels</option>
                  {labels.map((label) => (
                    <option key={label.id} value={String(label.id)}>
                      #{label.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={onReset}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
