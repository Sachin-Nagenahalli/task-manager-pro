# Task Manager Pro — Shared API & Frontend Contracts

All agents MUST adhere strictly to these contracts.

---

## 1. Conventions & Error Format

- **Base API Path**: `/api/v1`
- **Health Path**: `/actuator/health` (public `GET`), `/actuator/info` (authenticated)
- **Authentication**: Stateless JWT (`Authorization: Bearer <accessToken>`).
  - Public routes: `/api/v1/auth/**`, `GET /actuator/health`, `OPTIONS /**`
  - All other `/api/v1/**` routes require valid JWT and enforce `user.id` ownership.
- **Standard Error Payload (`ApiError`)**:
  ```json
  {
    "status": 400,
    "error": "Bad Request",
    "message": "Validation failed",
    "path": "/api/v1/tasks",
    "timestamp": "2026-12-12T16:00:00Z",
    "fieldErrors": { "title": "Task title is required" }
  }
  ```
- **Pagination Wrapper (`PageResponse<T>`)**:
  `{ content: T[], page: number, size: number, totalElements: number, totalPages: number, last: boolean }`

---

## 2. Shared Enums

- `TaskStatus`: `"BACKLOG" | "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED"`
- `TaskPriority`: `"LOW" | "MEDIUM" | "HIGH" | "URGENT"`
- `HabitFrequency`: `"DAILY" | "WEEKLY"`
- `NotificationType`: `"REMINDER" | "OVERDUE" | "SYSTEM" | "ACHIEVEMENT"`
- `ThemeMode`: `"LIGHT" | "DARK" | "SYSTEM"`

---

## 3. Database Schema & Migration Ownership

- **Owner**: Agent 1 (Backend Core) owns `V1__init_schema.sql` (and any additive `V2__*` migrations approved by the Lead Architect).
- **Tables (MySQL 8.4 `taskmanager`)**:
  - `users` (`id`, `name`, `email`, `password_hash`, `role`, `bio`, `reset_token`, `reset_token_expires_at`, `created_at`, `updated_at`)
  - `projects` (`id`, `user_id` FK, `name`, `description`, `color`, `deadline`, `archived`, `created_at`, `updated_at`)
  - `tasks` (`id`, `user_id` FK, `project_id` FK nullable, `title`, `description`, `status`, `priority`, `due_date`, `due_time`, `completed_at`, `position`, `created_at`, `updated_at`)
  - `labels` (`id`, `user_id` FK, `name`, `color`, `created_at`, `updated_at`)
  - `task_labels` (`id`, `task_id` FK, `label_id` FK, `created_at`)
  - `subtasks` (`id`, `task_id` FK, `title`, `completed`, `position`, `created_at`, `updated_at`)
  - `habits` (`id`, `user_id` FK, `name`, `description`, `frequency`, `target_count`, `color`, `current_streak`, `longest_streak`, `created_at`, `updated_at`)
  - `habit_logs` (`id`, `habit_id` FK, `log_date`, `completed_count`, `notes`, `created_at`)
  - `notifications` (`id`, `user_id` FK, `task_id` FK nullable, `title`, `message`, `type`, `is_read`, `created_at`)
  - `activity_logs` (`id`, `user_id` FK, `entity_type`, `entity_id`, `action`, `description`, `created_at`)
  - `user_preferences` (`id`, `user_id` FK unique, `theme`, `email_notifications`, `push_reminders`, `overdue_alerts`, `daily_digest`, `default_view`, `created_at`, `updated_at`)

---

## 4. REST API Endpoints

### Auth (`/api/v1/auth`) — Owner: Agent 1
- `POST /api/v1/auth/register` (`{ name, email, password, role? }`) → `201 Created` `AuthResponse`
- `POST /api/v1/auth/login` (`{ email, password }`) → `200 OK` `AuthResponse`
- `POST /api/v1/auth/refresh` (`{ refreshToken }`) → `200 OK` `AuthResponse`
- `POST /api/v1/auth/forgot-password` (`{ email }`) → `200 OK` `MessageResponse`
- `POST /api/v1/auth/reset-password` (`{ token, newPassword }`) → `200 OK` `MessageResponse`

### Tasks (`/api/v1/tasks`) — Owner: Agent 2
- `GET /api/v1/tasks` → `200 OK` `PageResponse<TaskResponse>`
  - Query params: `search`, `status`, `priority`, `projectId`, `labelId`, `dueFilter` (`all|inbox|today|upcoming|overdue`), `startDate` (`YYYY-MM-DD`), `endDate` (`YYYY-MM-DD`), `sortBy` (`createdAt|dueDate|priority|position`), `sortDir` (`asc|desc`), `page` (`0`), `size` (`20`)
- `GET /api/v1/tasks/{id}` → `200 OK` `TaskResponse`
- `POST /api/v1/tasks` (`TaskRequest`) → `201 Created` `TaskResponse`
- `PUT /api/v1/tasks/{id}` (`TaskRequest`) → `200 OK` `TaskResponse`
- `PATCH /api/v1/tasks/{id}/toggle` → `200 OK` `TaskResponse`
- `PATCH /api/v1/tasks/{id}/status` (`{ status, position? }`) → `200 OK` `TaskResponse`
- `PATCH /api/v1/tasks/bulk` (`BulkTaskUpdateRequest`) → `200 OK` `List<TaskResponse>`
- `DELETE /api/v1/tasks/{id}` → `204 No Content`

### Projects (`/api/v1/projects`) & Labels (`/api/v1/labels`) — Owner: Agent 3
- `GET /api/v1/projects` → `200 OK` `List<ProjectResponse>`
- `GET /api/v1/projects/{id}` → `200 OK` `ProjectResponse`
- `POST /api/v1/projects` (`ProjectRequest`) → `201 Created` `ProjectResponse`
- `PUT /api/v1/projects/{id}` (`ProjectRequest`) → `200 OK` `ProjectResponse`
- `DELETE /api/v1/projects/{id}` → `204 No Content`
- `GET /api/v1/labels` → `200 OK` `List<LabelResponse>`
- `POST /api/v1/labels` (`LabelRequest`) → `201 Created` `LabelResponse`
- `PUT /api/v1/labels/{id}` (`LabelRequest`) → `200 OK` `LabelResponse`
- `DELETE /api/v1/labels/{id}` → `204 No Content`

### Habits (`/api/v1/habits`), Dashboard (`/api/v1/dashboard`), Analytics (`/api/v1/analytics`) — Owner: Agent 6
- `GET /api/v1/habits` → `200 OK` `List<HabitResponse>`
- `POST /api/v1/habits` (`HabitRequest`) → `201 Created` `HabitResponse`
- `PUT /api/v1/habits/{id}` (`HabitRequest`) → `200 OK` `HabitResponse`
- `DELETE /api/v1/habits/{id}` → `204 No Content`
- `POST /api/v1/habits/{id}/logs` (`HabitLogRequest`) → `200 OK` `HabitResponse`
- `GET /api/v1/habits/{id}/logs` → `200 OK` `List<HabitLogResponse>`
- `GET /api/v1/dashboard/summary` → `200 OK` `DashboardSummaryResponse`
- `GET /api/v1/dashboard/productivity` → `200 OK` `List<ProductivityPoint>`
- `GET /api/v1/analytics/weekly` → `200 OK` `AnalyticsResponse`
- `GET /api/v1/analytics/monthly` → `200 OK` `AnalyticsResponse`

### Notifications (`/api/v1/notifications`) & Settings (`/api/v1/settings`) — Owner: Agent 7
- `GET /api/v1/notifications` → `200 OK` `List<NotificationResponse>`
- `PATCH /api/v1/notifications/{id}/read` → `200 OK` `NotificationResponse`
- `PATCH /api/v1/notifications/read-all` → `204 No Content`
- `DELETE /api/v1/notifications/{id}` → `204 No Content`
- `GET /api/v1/settings/profile` → `200 OK` `UserResponse`
- `PUT /api/v1/settings/profile` (`ProfileUpdateRequest`) → `200 OK` `UserResponse`
- `PUT /api/v1/settings/password` (`PasswordChangeRequest`) → `200 OK` `MessageResponse`
- `GET /api/v1/settings/preferences` → `200 OK` `PreferencesResponse`
- `PUT /api/v1/settings/preferences` (`PreferencesRequest`) → `200 OK` `PreferencesResponse`

---

## 5. Frontend Routes & Service Conventions

- **API Client (`src/services/apiClient.ts`)**:
  - Axios instance with `baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1'`.
  - Request interceptor attaches `Authorization: Bearer <accessToken>`.
  - Response interceptor retries once via `POST /auth/refresh` on `401` and clears session if refresh fails.
- **Routes (`src/routes/AppRoutes.tsx`)**:
  - Public: `/login`, `/register`, `/forgot-password`, `/reset-password`
  - Protected: `/` (Dashboard), `/inbox`, `/tasks` (My Tasks), `/today`, `/upcoming`, `/calendar`, `/projects`, `/kanban`, `/labels`, `/habits`, `/analytics`, `/notifications`, `/profile`, `/settings`
