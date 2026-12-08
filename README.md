# Routine Tracker

A small full-stack routine tracker built with Go, Gin, PostgreSQL, and a vanilla JS frontend.

It lets you define weekly routines, view the tasks scheduled for a day, mark them complete, and browse scheduled activity by month.

## Features

- Create, update, and delete tasks
- Schedule tasks on a weekday at a specific time
- View scheduled tasks for a given weekday/date
- Mark scheduled tasks as completed for a date (toggle supported)
- Calendar view of scheduled tasks by month
- Static web UI served by the Go backend
- Database migrations applied automatically on startup

## Tech Stack

- **Backend:** Go, Gin
- **Database:** PostgreSQL, pgx
- **SQL layer:** sqlc-generated queries
- **Migrations:** goose
- **Frontend:** HTML, CSS, vanilla JavaScript

## Project Structure

```text
.
├── cmd/routinetracker/      # Application entrypoint
├── internal/
│   ├── database/            # DB connection, migrations, sqlc queries
│   ├── handler/             # HTTP handlers
│   ├── router/              # Route registration + static file serving
│   └── service/             # Business logic
├── migrations/              # Goose SQL migrations
├── web/                     # Frontend assets
├── compose.yaml             # Local app + Postgres setup
└── Dockerfile               # Multi-stage container build
```

## Requirements

- Go (matching `go.mod`)
- PostgreSQL
- Docker + Docker Compose (optional, for containerized run)

## Configuration

The server requires:

- `DATABASE_URL` — PostgreSQL connection string

Example:

```bash
export DATABASE_URL='postgres://routine_tracker:routine_tracker@localhost:5432/routine_tracker?sslmode=disable'
```

## Run with Docker Compose

```bash
docker compose up --build
```

This starts:

- `app` on `http://localhost:8080`
- `db` (Postgres 17) on `localhost:5432`

The app runs migrations from `./migrations` on startup.

## Run locally

1. Start PostgreSQL and create a database/user matching your `DATABASE_URL`.
2. Export `DATABASE_URL`.
3. Run the server:

```bash
go run ./cmd/routinetracker
```

Then open `http://localhost:8080`.

## API

Base path: `/api/v1`

### Tasks

- `GET /api/v1/tasks/day/:day` — list tasks scheduled for a weekday (`monday`..`sunday`)
- `POST /api/v1/tasks` — create a task
- `PUT /api/v1/tasks/:id` — update a task
- `DELETE /api/v1/tasks/:id` — delete a task

Example:

```bash
curl -X POST http://localhost:8080/api/v1/tasks \
  -H 'Content-Type: application/json' \
  -d '{"name":"Morning walk"}'
```

### Scheduled Tasks

- `GET /api/v1/scheduled-tasks/day/:day` — list scheduled tasks for a weekday
- `GET /api/v1/scheduled-tasks/:id` — get a scheduled task
- `POST /api/v1/scheduled-tasks` — create a scheduled task
- `PUT /api/v1/scheduled-tasks/:id` — update a scheduled task
- `DELETE /api/v1/scheduled-tasks/:id` — delete a scheduled task

Example:

```bash
curl -X POST http://localhost:8080/api/v1/scheduled-tasks \
  -H 'Content-Type: application/json' \
  -d '{"task_id":1,"weekday":"monday","hours":8,"minute":30}'
```

### Task Completions

- `GET /api/v1/task-completions/date/:date` — list completions for a date (`YYYY-MM-DD`)
- `GET /api/v1/task-completions/:id` — get a completion
- `POST /api/v1/task-completions` — create a completion
- `PUT /api/v1/task-completions/:id` — update a completion
- `PATCH /api/v1/task-completions/:id/toggle` — toggle completion state
- `DELETE /api/v1/task-completions/:id` — delete a completion

Example:

```bash
curl -X POST http://localhost:8080/api/v1/task-completions \
  -H 'Content-Type: application/json' \
  -d '{"scheduled_task_id":1,"scheduled_date":"2026-12-07","completed":true}'
```

### Calendar

- `GET /api/v1/calendar/:month` — list scheduled tasks for a month (`YYYY-MM`)

## Data Model

- `task` — a reusable activity (`name`)
- `scheduled_task` — a task assigned to a weekday/time
- `task_completion` — completion state for a scheduled task on a specific date

See [`migrations/00001_initial_schema.sql`](migrations/00001_initial_schema.sql) for the schema.

## Development Notes

- The backend serves the frontend from `./web`.
- Migrations are embedded-applied at startup via goose (`migrations/`).
- SQL queries live in `internal/database/queries/`; generated code is in `internal/database/sqlc/`.
