package handler

import (
	"errors"
	"fmt"
	"net/http"

	"routinetracker/internal/database/sqlc"
	"routinetracker/internal/service"

	"github.com/gin-gonic/gin"
)

type ScheduledTaskHandler interface {
	CreateScheduledTask(c *gin.Context)
	UpdateScheduledTask(c *gin.Context)
	GetScheduledTaskByID(c *gin.Context)
	DeleteScheduledTask(c *gin.Context)
	GetScheduledTasksFromDay(c *gin.Context)
}

type scheduledTaskHandler struct {
	scheduledTaskService service.ScheduledTaskService
}

type scheduledTaskRequest struct {
	TaskID  *int64 `json:"task_id" binding:"required"`
	Weekday string `json:"weekday" binding:"required"`
	Hours   *int   `json:"hours" binding:"required"`
	Minute  *int   `json:"minute" binding:"required"`
}

func NewScheduledTaskHandler(queries *sqlc.Queries) ScheduledTaskHandler {
	return &scheduledTaskHandler{
		scheduledTaskService: service.NewScheduledTaskService(queries),
	}
}

func (h *scheduledTaskHandler) CreateScheduledTask(c *gin.Context) {
	var request scheduledTaskRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "task_id, weekday, hours, and minute are required"})
		return
	}

	task, err := h.scheduledTaskService.CreateScheduledTask(
		c.Request.Context(), *request.TaskID, request.Weekday, *request.Hours, *request.Minute,
	)
	if handleScheduledTaskError(c, err, "creating") {
		return
	}
	c.JSON(http.StatusCreated, task)
}

func (h *scheduledTaskHandler) UpdateScheduledTask(c *gin.Context) {
	var request scheduledTaskRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "task_id, weekday, hours, and minute are required"})
		return
	}

	task, err := h.scheduledTaskService.UpdateScheduledTask(
		c.Request.Context(), c.Param("id"), *request.TaskID, request.Weekday, *request.Hours, *request.Minute,
	)
	if handleScheduledTaskError(c, err, "updating") {
		return
	}
	c.JSON(http.StatusOK, task)
}

func (h *scheduledTaskHandler) GetScheduledTaskByID(c *gin.Context) {
	task, err := h.scheduledTaskService.GetScheduledTaskByID(c.Request.Context(), c.Param("id"))
	if handleScheduledTaskError(c, err, "getting") {
		return
	}
	c.JSON(http.StatusOK, task)
}

func (h *scheduledTaskHandler) DeleteScheduledTask(c *gin.Context) {
	err := h.scheduledTaskService.DeleteScheduledTask(c.Request.Context(), c.Param("id"))
	if handleScheduledTaskError(c, err, "deleting") {
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "scheduled task deleted"})
}

func (h *scheduledTaskHandler) GetScheduledTasksFromDay(c *gin.Context) {
	tasks, err := h.scheduledTaskService.GetScheduledTasksFromDay(c.Request.Context(), c.Param("day"))
	if handleScheduledTaskError(c, err, "getting scheduled tasks") {
		return
	}
	if tasks == nil {
		tasks = []sqlc.GetTasksByWeekdayRow{}
	}
	c.JSON(http.StatusOK, tasks)
}

func handleScheduledTaskError(c *gin.Context, err error, action string) bool {
	switch {
	case err == nil:
		return false
	case errors.Is(err, service.ErrInvalidID),
		errors.Is(err, service.ErrInvalidWeekday),
		errors.Is(err, service.ErrInvalidScheduleTime):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrTaskNotFound),
		errors.Is(err, service.ErrScheduledTaskNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrScheduleConflict):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		fmt.Printf("error %s scheduled task: %v\n", action, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error " + action + " scheduled task"})
	}
	return true
}
