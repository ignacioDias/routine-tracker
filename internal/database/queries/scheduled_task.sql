-- name: CreateScheduledTask :one
INSERT INTO scheduled_task (task_id, weekday, hours, minute)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: UpdateScheduledTask :one
UPDATE scheduled_task
SET task_id = $2,
    weekday = $3,
    hours = $4,
    minute = $5
WHERE id = $1
RETURNING *;

-- name: GetScheduledTaskByID :one
SELECT *
FROM scheduled_task
WHERE id = $1;

-- name: DeleteScheduledTask :execrows
DELETE FROM scheduled_task
WHERE id = $1;

-- name: GetTasksByWeekday :many
SELECT
    t.id AS task_id,
    t.name,
    st.id AS scheduled_task_id,
    st.weekday,
    st.hours,
    st.minute,
    t.created_at,
    t.updated_at
FROM scheduled_task AS st
JOIN task AS t ON t.id = st.task_id
WHERE st.weekday = $1
ORDER BY st.hours, st.minute, t.id;
