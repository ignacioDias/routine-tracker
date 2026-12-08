package handler

import (
	"errors"
	"fmt"
	"net/http"

	"routinetracker/internal/database/sqlc"
	"routinetracker/internal/service"

	"github.com/gin-gonic/gin"
)

type CalendarHandler interface {
	GetTasksByMonth(c *gin.Context)
}

type calendarHandler struct {
	calendarService service.CalendarService
}

func NewCalendarHandler(queries *sqlc.Queries) CalendarHandler {
	return &calendarHandler{calendarService: service.NewCalendarService(queries)}
}

func (h *calendarHandler) GetTasksByMonth(c *gin.Context) {
	tasks, err := h.calendarService.GetTasksByMonth(c.Request.Context(), c.Param("month"))
	if errors.Is(err, service.ErrInvalidMonth) {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err != nil {
		fmt.Printf("error getting calendar tasks: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error getting calendar tasks"})
		return
	}
	if tasks == nil {
		tasks = []sqlc.GetCalendarTasksByMonthRow{}
	}
	c.JSON(http.StatusOK, tasks)
}
