# Task Manager Pro

Full-stack task, project, calendar, Kanban, habit, and productivity analytics platform built with **Spring Boot 4.2.0 (Java 25)**, **MySQL 8.4**, and **React 19 + TypeScript + Vite + Tailwind CSS**.

---

## Repository Layout

```text
task-manager-pro/
├── backend/              # Spring Boot 4.2 (Java 25) REST API, JWT security, Flyway, Actuator
├── frontend/             # React 19 + TypeScript + Vite + Tailwind CSS + Nginx SPA
├── docs/                 # Architecture, API contracts, ownership, and test reports
├── docker-compose.yml    # Full stack orchestration (mysql, backend, frontend)
└── .env.example          # Environment configuration template
```

Key documentation in `docs/`:
- [Development Plan](docs/DEVELOPMENT_PLAN.md)
- [API Contracts](docs/API_CONTRACTS.md)
- [Implementation Report](docs/IMPLEMENTATION_REPORT.md)
- [Test Report](docs/TEST_REPORT.md)

---

## Quick Start (Docker Compose)

The fastest way for any contributor to run the full stack (`MySQL 8.4` + `Spring Boot` + `React/Nginx`):

1. Clone the repository and create your local `.env` file:
   ```bash
   git clone https://github.com/Sachin-Nagenahalli/task-manager-pro.git
   cd task-manager-pro
   cp .env.example .env
   ```
2. Update passwords and `JWT_SECRET` in `.env` (never commit `.env`).
3. Build and start all services:
   ```bash
   docker compose up --build -d
   ```
4. Open the application:
   - **Frontend**: http://localhost:3000
   - **Backend Health**: http://localhost:8080/actuator/health

Demo account seeded automatically in non-test environments (`DemoDataInitializer`):
- **Email**: `demo@taskflow.app`
- **Password**: `Password1!`

---

## Local Development (Without Full Docker)

### Prerequisites
- Java 25 (JDK)
- Node.js 20+ & npm
- MySQL 8.4 (e.g., via `docker compose up -d mysql`)

### 1. Start MySQL
```bash
cp .env.example .env
docker compose up -d mysql
```

### 2. Run the Backend (Port `8080`)
Export your database credentials matching `.env`, then launch Spring Boot:
```bash
cd backend
SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3307/taskmanager" \
SPRING_DATASOURCE_USERNAME="taskmanager_app" \
SPRING_DATASOURCE_PASSWORD="<your-mysql-password>" \
./mvnw spring-boot:run
```

### 3. Run the Frontend (Port `5173`)
```bash
cd frontend
npm ci
npm run dev
```
Vite proxies `/api` and `/actuator` requests to `http://localhost:8080`.

---

## Running Tests

### Backend (`132` JUnit 5 + MockMvc + H2 integration tests — runs standalone)
```bash
cd backend
./mvnw test
```

### Frontend (`40` Vitest tests + ESLint + TypeScript/Vite build)
```bash
cd frontend
npm ci
npm run lint
npm run build
npm test
```

---

## Team Workflow & Collaboration Guidelines

1. Create a feature branch from `main`: `git checkout -b feat/<short-name>`.
2. Keep database schema changes additive using numbered Flyway migrations in `backend/src/main/resources/db/migration/` (`V2__...`, `V3__...`).
3. Keep `docs/API_CONTRACTS.md` and `frontend/src/types/api.ts` synchronized when modifying endpoints or DTOs.
4. Never commit `.env`, `target/`, `node_modules/`, `dist/`, or real credentials.
5. Verify `./mvnw test`, `npm run lint`, `npm run build`, and `npm test` pass before opening a pull request.
