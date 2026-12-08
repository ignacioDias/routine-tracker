package service

import (
	"context"
	"errors"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"routinetracker/internal/database/sqlc"
)

var (
	ErrInvalidID              = errors.New("invalid id")
	ErrInvalidTaskName        = errors.New("task name must be between 1 and 100 characters")
	ErrInvalidWeekday         = errors.New("invalid weekday")
	ErrInvalidScheduleTime    = errors.New("hours must be between 0 and 23 and minute between 0 and 59")
	ErrTaskNotFound           = errors.New("task not found")
	ErrScheduledTaskNotFound  = errors.New("scheduled task not found")
	ErrScheduleConflict       = errors.New("scheduled task already exists")
	ErrInvalidDate            = errors.New("date must use YYYY-MM-DD format")
	ErrTaskCompletionNotFound = errors.New("task completion not found")
	ErrCompletionConflict     = errors.New("completion already exists for this scheduled task and date")
	ErrInvalidMonth           = errors.New("month must use YYYY-MM format")
)

type TaskService interface {
	CreateTask(ctx context.Context, name string) (sqlc.Task, error)
	DeleteTask(ctx context.Context, id string) error
	GetAllTasks(ctx context.Context) ([]sqlc.Task, error)
	GetTasksFromDay(ctx context.Context, day string) ([]sqlc.GetTasksByWeekdayRow, error)
	UpdateTask(ctx context.Context, id string, name string) (sqlc.Task, error)
}

type taskService struct {
	queries *sqlc.Queries
}

func NewTaskService(queries *sqlc.Queries) TaskService {
	return &taskService{queries: queries}
}

func (s *taskService) CreateTask(ctx context.Context, name string) (sqlc.Task, error) {
	name, err := validateTaskName(name)
	if err != nil {
		return sqlc.Task{}, err
	}
	return s.queries.CreateTask(ctx, name)
}

func (s *taskService) DeleteTask(ctx context.Context, id string) error {
	idValue, err := parseTaskID(id)
	if err != nil {
		return err
	}
	rowsAffected, err := s.queries.DeleteTask(ctx, idValue)
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return ErrTaskNotFound
	}
	return nil
}

func (s *taskService) GetAllTasks(ctx context.Context) ([]sqlc.Task, error) {
	return s.queries.GetAllTasks(ctx)
}

func (s *taskService) GetTasksFromDay(ctx context.Context, day string) ([]sqlc.GetTasksByWeekdayRow, error) {
	weekday, err := parseWeekday(day)
	if err != nil {
		return nil, err
	}
	return s.queries.GetTasksByWeekday(ctx, weekday)
}

func (s *taskService) UpdateTask(ctx context.Context, id string, name string) (sqlc.Task, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.Task{}, err
	}
	name, err = validateTaskName(name)
	if err != nil {
		return sqlc.Task{}, err
	}

	task, err := s.queries.UpdateTask(ctx, sqlc.UpdateTaskParams{
		ID:   idValue,
		Name: name,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.Task{}, ErrTaskNotFound
	}
	return task, err
}

func parseWeekday(day string) (sqlc.Weekday, error) {
	weekday := sqlc.Weekday(strings.ToLower(strings.TrimSpace(day)))
	switch weekday {
	case sqlc.WeekdayMonday, sqlc.WeekdayTuesday, sqlc.WeekdayWednesday,
		sqlc.WeekdayThursday, sqlc.WeekdayFriday, sqlc.WeekdaySaturday,
		sqlc.WeekdaySunday:
		return weekday, nil
	default:
		return "", ErrInvalidWeekday
	}
}

func parseTaskID(id string) (int64, error) {
	idValue, err := strconv.ParseInt(id, 10, 64)
	if err != nil || idValue <= 0 {
		return 0, ErrInvalidID
	}
	return idValue, nil
}

func validateTaskName(name string) (string, error) {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 100 {
		return "", ErrInvalidTaskName
	}
	return name, nil
}
