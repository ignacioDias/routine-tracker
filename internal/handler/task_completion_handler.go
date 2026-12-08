package handler

import (
	"errors"
	"fmt"
	"net/http"

	"routinetracker/internal/database/sqlc"
	"routinetracker/internal/service"

	"github.com/gin-gonic/gin"
)

type TaskCompletionHandler interface {
	CreateTaskCompletion(c *gin.Context)
	GetTaskCompletionByID(c *gin.Context)
	GetTaskCompletionsByDate(c *gin.Context)
	UpdateTaskCompletion(c *gin.Context)
	ToggleTaskCompletion(c *gin.Context)
	DeleteTaskCompletion(c *gin.Context)
}

type taskCompletionHandler struct {
	completionService service.TaskCompletionService
}

type taskCompletionRequest struct {
	ScheduledTaskID *int64 `json:"scheduled_task_id" binding:"required"`
	ScheduledDate   string `json:"scheduled_date" binding:"required"`
	Completed       *bool  `json:"completed"`
}

func NewTaskCompletionHandler(queries *sqlc.Queries) TaskCompletionHandler {
	return &taskCompletionHandler{
		completionService: service.NewTaskCompletionService(queries),
	}
}

func (h *taskCompletionHandler) CreateTaskCompletion(c *gin.Context) {
	var request taskCompletionRequest
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "scheduled_task_id and scheduled_date are required"})
		return
	}
	completed := request.Completed != nil && *request.Completed

	completion, err := h.completionService.CreateTaskCompletion(
		c.Request.Context(), *request.ScheduledTaskID, request.ScheduledDate, completed,
	)
	if handleTaskCompletionError(c, err, "creating") {
		return
	}
	c.JSON(http.StatusCreated, completion)
}

func (h *taskCompletionHandler) GetTaskCompletionByID(c *gin.Context) {
	completion, err := h.completionService.GetTaskCompletionByID(c.Request.Context(), c.Param("id"))
	if handleTaskCompletionError(c, err, "getting") {
		return
	}
	c.JSON(http.StatusOK, completion)
}

func (h *taskCompletionHandler) GetTaskCompletionsByDate(c *gin.Context) {
	completions, err := h.completionService.GetTaskCompletionsByDate(c.Request.Context(), c.Param("date"))
	if handleTaskCompletionError(c, err, "getting") {
		return
	}
	if completions == nil {
		completions = []sqlc.TaskCompletion{}
	}
	c.JSON(http.StatusOK, completions)
}

func (h *taskCompletionHandler) UpdateTaskCompletion(c *gin.Context) {
	var request taskCompletionRequest
	if err := c.ShouldBindJSON(&request); err != nil || request.Completed == nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "scheduled_task_id, scheduled_date, and completed are required"})
		return
	}

	completion, err := h.completionService.UpdateTaskCompletion(
		c.Request.Context(), c.Param("id"), *request.ScheduledTaskID,
		request.ScheduledDate, *request.Completed,
	)
	if handleTaskCompletionError(c, err, "updating") {
		return
	}
	c.JSON(http.StatusOK, completion)
}

func (h *taskCompletionHandler) ToggleTaskCompletion(c *gin.Context) {
	completion, err := h.completionService.ToggleTaskCompletion(c.Request.Context(), c.Param("id"))
	if handleTaskCompletionError(c, err, "toggling") {
		return
	}
	c.JSON(http.StatusOK, completion)
}

func (h *taskCompletionHandler) DeleteTaskCompletion(c *gin.Context) {
	err := h.completionService.DeleteTaskCompletion(c.Request.Context(), c.Param("id"))
	if handleTaskCompletionError(c, err, "deleting") {
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "task completion deleted"})
}

func handleTaskCompletionError(c *gin.Context, err error, action string) bool {
	switch {
	case err == nil:
		return false
	case errors.Is(err, service.ErrInvalidID), errors.Is(err, service.ErrInvalidDate):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrScheduledTaskNotFound), errors.Is(err, service.ErrTaskCompletionNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
	case errors.Is(err, service.ErrCompletionConflict):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		fmt.Printf("error %s task completion: %v\n", action, err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error " + action + " task completion"})
	}
	return true
}
