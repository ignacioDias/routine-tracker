-- name: CreateTask :one
INSERT INTO task (name)
VALUES ($1)
RETURNING *;

-- name: UpdateTask :one
UPDATE task
SET name = $2,
    updated_at = NOW()
WHERE id = $1
RETURNING *;

-- name: DeleteTask :execrows
DELETE FROM task
WHERE id = $1;

-- name: GetAllTasks :many
SELECT *
FROM task
ORDER BY name, id;
