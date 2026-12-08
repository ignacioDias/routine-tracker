package service

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"routinetracker/internal/database/sqlc"
)

type ScheduledTaskService interface {
	CreateScheduledTask(ctx context.Context, taskID int64, weekday string, hours, minute int) (sqlc.ScheduledTask, error)
	UpdateScheduledTask(ctx context.Context, id string, taskID int64, weekday string, hours, minute int) (sqlc.ScheduledTask, error)
	GetScheduledTaskByID(ctx context.Context, id string) (sqlc.ScheduledTask, error)
	DeleteScheduledTask(ctx context.Context, id string) error
	GetScheduledTasksFromDay(ctx context.Context, day string) ([]sqlc.GetTasksByWeekdayRow, error)
}

type scheduledTaskService struct {
	queries *sqlc.Queries
}

func NewScheduledTaskService(queries *sqlc.Queries) ScheduledTaskService {
	return &scheduledTaskService{queries: queries}
}

func (s *scheduledTaskService) CreateScheduledTask(ctx context.Context, taskID int64, day string, hours, minute int) (sqlc.ScheduledTask, error) {
	weekday, err := validateSchedule(taskID, day, hours, minute)
	if err != nil {
		return sqlc.ScheduledTask{}, err
	}

	task, err := s.queries.CreateScheduledTask(ctx, sqlc.CreateScheduledTaskParams{
		TaskID:  taskID,
		Weekday: weekday,
		Hours:   int16(hours),
		Minute:  int16(minute),
	})
	return task, mapScheduledTaskError(err)
}

func (s *scheduledTaskService) UpdateScheduledTask(ctx context.Context, id string, taskID int64, day string, hours, minute int) (sqlc.ScheduledTask, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.ScheduledTask{}, err
	}
	weekday, err := validateSchedule(taskID, day, hours, minute)
	if err != nil {
		return sqlc.ScheduledTask{}, err
	}

	task, err := s.queries.UpdateScheduledTask(ctx, sqlc.UpdateScheduledTaskParams{
		ID:      idValue,
		TaskID:  taskID,
		Weekday: weekday,
		Hours:   int16(hours),
		Minute:  int16(minute),
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.ScheduledTask{}, ErrScheduledTaskNotFound
	}
	return task, mapScheduledTaskError(err)
}

func (s *scheduledTaskService) GetScheduledTaskByID(ctx context.Context, id string) (sqlc.ScheduledTask, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.ScheduledTask{}, err
	}
	task, err := s.queries.GetScheduledTaskByID(ctx, idValue)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.ScheduledTask{}, ErrScheduledTaskNotFound
	}
	return task, err
}

func (s *scheduledTaskService) DeleteScheduledTask(ctx context.Context, id string) error {
	idValue, err := parseTaskID(id)
	if err != nil {
		return err
	}
	rowsAffected, err := s.queries.DeleteScheduledTask(ctx, idValue)
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return ErrScheduledTaskNotFound
	}
	return nil
}

func (s *scheduledTaskService) GetScheduledTasksFromDay(ctx context.Context, day string) ([]sqlc.GetTasksByWeekdayRow, error) {
	weekday, err := parseWeekday(day)
	if err != nil {
		return nil, err
	}
	return s.queries.GetTasksByWeekday(ctx, weekday)
}

func validateSchedule(taskID int64, day string, hours, minute int) (sqlc.Weekday, error) {
	if taskID <= 0 {
		return "", ErrInvalidID
	}
	weekday, err := parseWeekday(day)
	if err != nil {
		return "", err
	}
	if hours < 0 || hours > 23 || minute < 0 || minute > 59 {
		return "", ErrInvalidScheduleTime
	}
	return weekday, nil
}

func mapScheduledTaskError(err error) error {
	if err == nil {
		return nil
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23503":
			return ErrTaskNotFound
		case "23505":
			return ErrScheduleConflict
		}
	}
	return err
}
