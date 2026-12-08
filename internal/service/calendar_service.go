package service

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"routinetracker/internal/database/sqlc"
)

type CalendarService interface {
	GetTasksByMonth(ctx context.Context, month string) ([]sqlc.GetCalendarTasksByMonthRow, error)
}

type calendarService struct {
	queries *sqlc.Queries
}

func NewCalendarService(queries *sqlc.Queries) CalendarService {
	return &calendarService{queries: queries}
}

func (s *calendarService) GetTasksByMonth(ctx context.Context, month string) ([]sqlc.GetCalendarTasksByMonthRow, error) {
	parsedMonth, err := time.Parse("2006-01", month)
	if err != nil {
		return nil, ErrInvalidMonth
	}
	monthDate := pgtype.Date{Time: parsedMonth, Valid: true}
	return s.queries.GetCalendarTasksByMonth(ctx, monthDate)
}
