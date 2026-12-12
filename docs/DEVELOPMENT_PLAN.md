# Task Manager Pro — Development Plan

## 1. Repository Audit Summary

### Discovered Assets Across Disk
1. **Active Backend Workspace**: `/Users/a2251/Downloads/taskmanager-backend`
   - Spring Boot `4.2.0`, Java `25`, Maven Wrapper (`./mvnw`), MySQL `8.4` (`localhost:3307/taskmanager`).
   - Currently has `TaskmanagerBackendApplication.java`, `SecurityConfig.java`, `application.properties`, `application-local.properties`, `spring-boot-starter-actuator`, and 5 passing tests.
   - Connected MySQL `taskmanager` database currently contains only `flyway_schema_history`.
2. **Existing Domain Backend**: `/Users/a2251/Documents/FRONTEND_LEARNING /backend`
   - Spring Boot `3.4.3`, Java `21`, 80 compiling Java files: 11 JPA entities, 5 enums, Flyway `V1__init_schema.sql`, 10 repositories, DTOs, `EntityMapper`, JWT security (`JwtService`, `JwtAuthenticationFilter`, `CustomUserDetailsService`), `GlobalExceptionHandler`, `DemoDataInitializer`, and 10 services.
   - **Missing**: `controller/` package (0 REST endpoints), test suite (`src/test/java`), Actuator, and alignment with MySQL `localhost:3307/taskmanager`.
3. **Existing React + TypeScript Frontend**: `/Users/a2251/Documents/FRONTEND_LEARNING /react-learning`
   - React `19.3.1`, TypeScript `6.0.3`, Vite `8.4.2`, Tailwind CSS `4.3.5`, React Router `7.18.7`, Axios `1.22.0`, Recharts `3.11.3`, Lucide icons, Vitest `5.1.2`.
   - `npm run lint` and `npm run build` pass.
   - **Completed UI**: `Login`, `Register`, `AppLayout` (`Header`, `Navbar`, `Sidebar`), `DashboardPage`, `TasksPage`, `ProfilePage`, `SettingsPage`, `Theme` (`light`/`dark`/`system`).
   - **Missing**: Axios API integration (`storageService.ts` uses `localStorage` only), `ForgotPassword`/`ResetPassword`, `Inbox`, `My Tasks` multi-view, `Today`, `Upcoming`, `Calendar`, `Projects`, `Kanban`, `Labels`, `Habits`, `Analytics`, `Notifications`, and Vitest test suite.
4. **Docker / Nginx**:
   - `taskmanager-mysql` (`mysql:8.4`, host port `3307`) is running via `docker run`. No `docker-compose.yml` or app `Dockerfile`/Nginx configs exist yet.

---

## 2. Unification & Execution Strategy

1. **Backend Consolidation (`/Users/a2251/Downloads/taskmanager-backend`)**:
   - Preserve Spring Boot `4.2.0`, Java `25`, `./mvnw`, Actuator config, and MySQL `localhost:3307/taskmanager` connection.
   - Port/integrate the 80 domain Java files and `V1__init_schema.sql` from `/Users/a2251/Documents/FRONTEND_LEARNING /backend` (updating dependencies for `jjwt 0.12.6`, `h2` test scope, and Spring Boot 4.2 / Jackson 3 compatibility).
   - Add all missing REST controllers, missing service methods (`NotificationService.deleteNotification`, `HabitService.getHabitLogs`, `TaskService` status/position & date-range/dueFilter support), and comprehensive backend tests.
2. **Frontend Completion (`/Users/a2251/Documents/FRONTEND_LEARNING /react-learning`)**:
   - Preserve existing `Login`, `Register`, `AppLayout`, Tailwind styling, and TypeScript strictness.
   - Replace `localStorage`-backed CRUD with real Axios API services (`apiClient.ts` with JWT Bearer + `/auth/refresh` interceptor).
   - Implement all missing pages, routes, confirmation dialogs, loading/error/empty states, and Vitest + React Testing Library tests.
3. **Infrastructure**:
   - Add `Dockerfile`s, `nginx.conf` (SPA routing + `/api/` & `/actuator/` proxy), `docker-compose.yml`, `.env.example`, and updated `README.md`.

---

## 3. Phased Execution Roadmap

- **Phase 1 (Lead Architect)**: Complete audit and lock `DEVELOPMENT_PLAN.md`, `API_CONTRACTS.md`, and `AGENT_OWNERSHIP.md`.
- **Phase 2–4 (Parallel Execution Batches)**:
  - **Batch A (Backend Foundation & Domain APIs)**:
    - Agent 1: Backend Core (Boot 4.2 + Java 25 `pom.xml`, Flyway `V1__init_schema.sql`, Auth/JWT, `SecurityConfig` preserving `/actuator/health`, `GlobalExceptionHandler`, `AuthController`).
    - Agent 2: Task Management API (`TaskController`, `TaskService` filters/dueFilter/date-range/status-position, unit + integration tests).
    - Agent 3: Projects & Labels (`ProjectController`, `LabelController`, project-task & task-label tests).
    - Agent 6 (Backend half): Habits & Analytics (`HabitController`, `DashboardController`, `AnalyticsController`, tests).
    - Agent 7 (Backend half): Notifications & Settings (`NotificationController`, `SettingsController`, `deleteNotification`, tests).
  - **Batch B (Frontend Integration & Pages, in parallel once Batch A contracts are verified)**:
    - Agent 4: Core Frontend Pages (`apiClient.ts`, `AuthContext` API integration, `Dashboard`, `Inbox`, `My Tasks`, `Today`, `Upcoming`, shared task components).
    - Agent 5: Calendar & Kanban (`CalendarPage` month/week + date task creation, `KanbanPage` drag-and-drop status persistence).
    - Agent 6 (Frontend half): Habits & Analytics (`HabitsPage`, `AnalyticsPage` with Recharts).
    - Agent 7 (Frontend half): Notifications & Settings (`NotificationsPage`, `SettingsPage`, `ProfilePage`, `ForgotPassword`/`ResetPassword`).
  - **Batch C (QA & DevOps)**:
    - Agent 8: Backend/Frontend test infrastructure verification, `Dockerfile`s, `nginx.conf`, `docker-compose.yml`, health checks, E2E verification.
- **Phase 5 (Lead Architect Integration)**: Verify Flyway migrations on MySQL `localhost:3307/taskmanager`, verify all routes/CRUD, remove obsolete mock data, run full backend + frontend + E2E suites.
- **Phase 6–7 (Verification & Final Deliverables)**: Produce `IMPLEMENTATION_REPORT.md`, `TEST_REPORT.md`, and updated `README.md`.
