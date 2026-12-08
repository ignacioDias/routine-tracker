-- +goose Up
CREATE TYPE weekday AS ENUM (
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday'
);

CREATE TABLE task (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE scheduled_task (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    task_id BIGINT NOT NULL REFERENCES task(id) ON DELETE CASCADE,
    weekday weekday NOT NULL,
    hours SMALLINT NOT NULL CHECK (hours BETWEEN 0 AND 23),
    minute SMALLINT NOT NULL CHECK (minute BETWEEN 0 AND 59),

    UNIQUE (task_id, weekday, hours, minute)
);

CREATE TABLE task_completion (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    scheduled_task_id BIGINT NOT NULL
        REFERENCES scheduled_task(id) ON DELETE CASCADE,
    scheduled_date DATE NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMPTZ,

    UNIQUE (scheduled_task_id, scheduled_date),

    CHECK (
        (completed = FALSE AND completed_at IS NULL)
        OR
        (completed = TRUE AND completed_at IS NOT NULL)
    )
);

CREATE INDEX idx_scheduled_task_task_id
    ON scheduled_task(task_id);

CREATE INDEX idx_task_completion_date
    ON task_completion(scheduled_date);
