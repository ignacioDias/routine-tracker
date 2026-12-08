-- name: GetCalendarTasksByMonth :many
WITH month_days AS (
    SELECT generated_day::date AS scheduled_date
    FROM generate_series(
        date_trunc('month', $1::date),
        date_trunc('month', $1::date) + INTERVAL '1 month' - INTERVAL '1 day',
        INTERVAL '1 day'
    ) AS days(generated_day)
)
SELECT
    days.scheduled_date,
    t.id AS task_id,
    t.name AS task_name,
    st.id AS scheduled_task_id,
    st.weekday,
    st.hours,
    st.minute,
    COALESCE(tc.completed, FALSE) AS completed,
    tc.id AS task_completion_id,
    tc.completed_at
FROM month_days AS days
JOIN scheduled_task AS st
    ON st.weekday = CASE EXTRACT(ISODOW FROM days.scheduled_date)::int
        WHEN 1 THEN 'monday'::weekday
        WHEN 2 THEN 'tuesday'::weekday
        WHEN 3 THEN 'wednesday'::weekday
        WHEN 4 THEN 'thursday'::weekday
        WHEN 5 THEN 'friday'::weekday
        WHEN 6 THEN 'saturday'::weekday
        WHEN 7 THEN 'sunday'::weekday
    END
JOIN task AS t ON t.id = st.task_id
LEFT JOIN task_completion AS tc
    ON tc.scheduled_task_id = st.id
    AND tc.scheduled_date = days.scheduled_date
ORDER BY days.scheduled_date, st.hours, st.minute, t.id;
