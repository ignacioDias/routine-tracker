package service

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"

	"routinetracker/internal/database/sqlc"
)

type TaskCompletionService interface {
	CreateTaskCompletion(ctx context.Context, scheduledTaskID int64, date string, completed bool) (sqlc.TaskCompletion, error)
	GetTaskCompletionByID(ctx context.Context, id string) (sqlc.TaskCompletion, error)
	GetTaskCompletionsByDate(ctx context.Context, date string) ([]sqlc.TaskCompletion, error)
	UpdateTaskCompletion(ctx context.Context, id string, scheduledTaskID int64, date string, completed bool) (sqlc.TaskCompletion, error)
	ToggleTaskCompletion(ctx context.Context, id string) (sqlc.TaskCompletion, error)
	DeleteTaskCompletion(ctx context.Context, id string) error
}

type taskCompletionService struct {
	queries *sqlc.Queries
}

func NewTaskCompletionService(queries *sqlc.Queries) TaskCompletionService {
	return &taskCompletionService{queries: queries}
}

func (s *taskCompletionService) CreateTaskCompletion(ctx context.Context, scheduledTaskID int64, date string, completed bool) (sqlc.TaskCompletion, error) {
	if scheduledTaskID <= 0 {
		return sqlc.TaskCompletion{}, ErrInvalidID
	}
	scheduledDate, err := parseCompletionDate(date)
	if err != nil {
		return sqlc.TaskCompletion{}, err
	}

	completion, err := s.queries.CreateTaskCompletion(ctx, sqlc.CreateTaskCompletionParams{
		ScheduledTaskID: scheduledTaskID,
		ScheduledDate:   scheduledDate,
		Completed:       completed,
	})
	return completion, mapTaskCompletionError(err)
}

func (s *taskCompletionService) GetTaskCompletionByID(ctx context.Context, id string) (sqlc.TaskCompletion, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.TaskCompletion{}, err
	}
	completion, err := s.queries.GetTaskCompletionByID(ctx, idValue)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.TaskCompletion{}, ErrTaskCompletionNotFound
	}
	return completion, err
}

func (s *taskCompletionService) GetTaskCompletionsByDate(ctx context.Context, date string) ([]sqlc.TaskCompletion, error) {
	scheduledDate, err := parseCompletionDate(date)
	if err != nil {
		return nil, err
	}
	return s.queries.GetTaskCompletionsByDate(ctx, scheduledDate)
}

func (s *taskCompletionService) UpdateTaskCompletion(ctx context.Context, id string, scheduledTaskID int64, date string, completed bool) (sqlc.TaskCompletion, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.TaskCompletion{}, err
	}
	if scheduledTaskID <= 0 {
		return sqlc.TaskCompletion{}, ErrInvalidID
	}
	scheduledDate, err := parseCompletionDate(date)
	if err != nil {
		return sqlc.TaskCompletion{}, err
	}

	completion, err := s.queries.UpdateTaskCompletion(ctx, sqlc.UpdateTaskCompletionParams{
		ID:              idValue,
		ScheduledTaskID: scheduledTaskID,
		ScheduledDate:   scheduledDate,
		Completed:       completed,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.TaskCompletion{}, ErrTaskCompletionNotFound
	}
	return completion, mapTaskCompletionError(err)
}

func (s *taskCompletionService) ToggleTaskCompletion(ctx context.Context, id string) (sqlc.TaskCompletion, error) {
	idValue, err := parseTaskID(id)
	if err != nil {
		return sqlc.TaskCompletion{}, err
	}
	completion, err := s.queries.ToggleTaskCompletion(ctx, idValue)
	if errors.Is(err, pgx.ErrNoRows) {
		return sqlc.TaskCompletion{}, ErrTaskCompletionNotFound
	}
	return completion, err
}

func (s *taskCompletionService) DeleteTaskCompletion(ctx context.Context, id string) error {
	idValue, err := parseTaskID(id)
	if err != nil {
		return err
	}
	rowsAffected, err := s.queries.DeleteTaskCompletion(ctx, idValue)
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return ErrTaskCompletionNotFound
	}
	return nil
}

func parseCompletionDate(date string) (pgtype.Date, error) {
	parsed, err := time.Parse("2006-01-02", date)
	if err != nil {
		return pgtype.Date{}, ErrInvalidDate
	}
	return pgtype.Date{Time: parsed, Valid: true}, nil
}

func mapTaskCompletionError(err error) error {
	if err == nil {
		return nil
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) {
		switch pgErr.Code {
		case "23503":
			return ErrScheduledTaskNotFound
		case "23505":
			return ErrCompletionConflict
		}
	}
	return err
}
