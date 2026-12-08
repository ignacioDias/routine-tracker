-- name: CreateTaskCompletion :one
INSERT INTO task_completion (scheduled_task_id, scheduled_date, completed, completed_at)
VALUES ($1, $2, $3, CASE WHEN $3 THEN NOW() ELSE NULL END)
RETURNING *;

-- name: UpdateTaskCompletion :one
UPDATE task_completion
SET scheduled_task_id = $2,
    scheduled_date = $3,
    completed = $4,
    completed_at = CASE WHEN $4 THEN COALESCE(completed_at, NOW()) ELSE NULL END
WHERE id = $1
RETURNING *;

-- name: ToggleTaskCompletion :one
UPDATE task_completion
SET completed = NOT completed,
    completed_at = CASE WHEN completed THEN NULL ELSE NOW() END
WHERE id = $1
RETURNING *;

-- name: GetTaskCompletionByID :one
SELECT *
FROM task_completion
WHERE id = $1;

-- name: GetTaskCompletionsByDate :many
SELECT *
FROM task_completion
WHERE scheduled_date = $1
ORDER BY scheduled_task_id;

-- name: DeleteTaskCompletion :execrows
DELETE FROM task_completion
WHERE id = $1;
