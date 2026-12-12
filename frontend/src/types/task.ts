export type TaskStatus = 'pending' | 'completed';

export type TaskPriority = 'low' | 'medium' | 'high';

export const TASK_CATEGORIES = [
  'Work',
  'Personal',
  'Engineering',
  'Design',
  'Marketing',
  'Operations',
] as const;

export type TaskCategory = (typeof TASK_CATEGORIES)[number];

export type TaskSortBy =
  | 'createdAt_desc'
  | 'createdAt_asc'
  | 'dueDate_asc'
  | 'dueDate_desc';

export type StatusFilter = 'all' | TaskStatus | 'overdue';
export type PriorityFilter = 'all' | TaskPriority;
export type CategoryFilter = 'all' | TaskCategory;

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  category: TaskCategory;
  createdAt: string;
  dueDate: string;
}

export interface TaskFormData {
  title: string;
  description: string;
  priority: TaskPriority;
  category: TaskCategory;
  dueDate: string;
  status?: TaskStatus;
}

export interface TaskFilterState {
  search: string;
  status: StatusFilter;
  priority: PriorityFilter;
  category: CategoryFilter;
  sortBy: TaskSortBy;
}

export interface TaskStats {
  total: number;
  completed: number;
  pending: number;
  overdue: number;
  completionRate: number;
}
