export type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'COMPLETED';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type HabitFrequency = 'DAILY' | 'WEEKLY';
export type NotificationType = 'REMINDER' | 'OVERDUE' | 'SYSTEM' | 'ACHIEVEMENT';
export type ThemeMode = 'LIGHT' | 'DARK' | 'SYSTEM';

export interface ApiError {
  status: number;
  error: string;
  message: string;
  path: string;
  timestamp: string;
  fieldErrors?: Record<string, string> | null;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ApiUser {
  id: number;
  name: string;
  email: string;
  role: string;
  bio: string | null;
  createdAt: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: ApiUser;
}

export interface MessageResponse {
  message: string;
  resetTokenPreview?: string | null;
}

export interface LabelResponse {
  id: number;
  name: string;
  color: string;
  createdAt: string;
}

export interface LabelRequest {
  name: string;
  color?: string;
}

export interface ProjectResponse {
  id: number;
  name: string;
  description: string | null;
  color: string;
  deadline: string | null;
  archived: boolean;
  totalTasks: number;
  completedTasks: number;
  progressPercentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectRequest {
  name: string;
  description?: string;
  color?: string;
  deadline?: string | null;
  archived?: boolean;
}

export interface SubtaskDto {
  id?: number;
  title: string;
  completed?: boolean;
  position?: number;
}

export interface TaskResponse {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  dueTime: string | null;
  completedAt: string | null;
  position: number;
  projectId: number | null;
  projectName: string | null;
  projectColor: string | null;
  labels: LabelResponse[];
  subtasks: SubtaskDto[];
  overdue: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskRequest {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  dueTime?: string | null;
  projectId?: number | null;
  labelIds?: number[];
  subtasks?: SubtaskDto[];
  position?: number;
}

export interface TaskQueryParams {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: number;
  labelId?: number;
  dueFilter?: 'all' | 'inbox' | 'today' | 'upcoming' | 'overdue';
  startDate?: string;
  endDate?: string;
  sortBy?: 'createdAt' | 'dueDate' | 'priority' | 'position';
  sortDir?: 'asc' | 'desc';
  page?: number;
  size?: number;
}

export interface BulkTaskUpdateRequest {
  taskIds: number[];
  status?: TaskStatus;
  priority?: TaskPriority;
  projectId?: number | null;
  clearProject?: boolean;
}

export interface TaskStatusUpdateRequest {
  status: TaskStatus;
  position?: number;
}

export interface HabitLogResponse {
  id: number;
  logDate: string;
  completedCount: number;
  notes: string | null;
  createdAt: string;
}

export interface HabitLogRequest {
  logDate?: string;
  completedCount?: number;
  notes?: string;
}

export interface HabitResponse {
  id: number;
  name: string;
  description: string | null;
  frequency: HabitFrequency;
  targetCount: number;
  color: string;
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  recentLogs: HabitLogResponse[];
  createdAt: string;
}

export interface HabitRequest {
  name: string;
  description?: string;
  frequency?: HabitFrequency;
  targetCount?: number;
  color?: string;
}

export interface ProductivityPoint {
  label: string;
  completed: number;
  created: number;
}

export interface ActivityItem {
  id: number;
  entityType: string;
  entityId: number | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface DashboardSummaryResponse {
  totalTasks: number;
  completedTasks: number;
  pendingTasks: number;
  overdueTasks: number;
  todayTasks: number;
  completionRate: number;
  priorityDistribution: Record<string, number>;
  upcomingDeadlines: TaskResponse[];
  projectProgress: ProjectResponse[];
  recentActivity: ActivityItem[];
}

export interface ProjectCompletionItem {
  projectName: string;
  color: string;
  completed: number;
  remaining: number;
}

export interface AnalyticsResponse {
  period: string;
  totalTasks: number;
  completedTasks: number;
  overdueTasks: number;
  completionPercentage: number;
  trend: ProductivityPoint[];
  priorityDistribution: Record<string, number>;
  projectCompletion: ProjectCompletionItem[];
}

export interface NotificationResponse {
  id: number;
  taskId: number | null;
  title: string;
  message: string;
  type: NotificationType;
  read: boolean;
  createdAt: string;
}

export interface ProfileUpdateRequest {
  name: string;
  role?: string;
  bio?: string;
}

export interface PasswordChangeRequest {
  currentPassword: string;
  newPassword: string;
}

export interface PreferencesRequest {
  theme?: ThemeMode;
  emailNotifications?: boolean;
  pushReminders?: boolean;
  overdueAlerts?: boolean;
  dailyDigest?: boolean;
  defaultView?: string;
}

export interface PreferencesResponse {
  theme: ThemeMode;
  emailNotifications: boolean;
  pushReminders: boolean;
  overdueAlerts: boolean;
  dailyDigest: boolean;
  defaultView: string;
}
