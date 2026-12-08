package handler

import (
	"errors"
	"fmt"
	"net/http"

	"routinetracker/internal/database/sqlc"
	"routinetracker/internal/service"

	"github.com/gin-gonic/gin"
)

type TaskHandler interface {
	CreateTask(c *gin.Context)
	UpdateTask(c *gin.Context)
	DeleteTask(c *gin.Context)
	GetAllTasks(c *gin.Context)
	GetTasksFromDay(c *gin.Context)
}

type taskHandler struct {
	taskService service.TaskService
}

func NewTaskHandler(queries *sqlc.Queries) TaskHandler {
	return &taskHandler{taskService: service.NewTaskService(queries)}
}

func (h *taskHandler) CreateTask(c *gin.Context) {
	var request struct {
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	task, err := h.taskService.CreateTask(c.Request.Context(), request.Name)
	if errors.Is(err, service.ErrInvalidTaskName) {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	if err != nil {
		fmt.Printf("error creating task: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error creating task"})
		return
	}
	c.JSON(http.StatusCreated, task)
}

func (h *taskHandler) UpdateTask(c *gin.Context) {
	var request struct {
		Name string `json:"name"`
	}
	if err := c.ShouldBindJSON(&request); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid request body"})
		return
	}

	task, err := h.taskService.UpdateTask(c.Request.Context(), c.Param("id"), request.Name)
	switch {
	case errors.Is(err, service.ErrInvalidID), errors.Is(err, service.ErrInvalidTaskName):
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	case errors.Is(err, service.ErrTaskNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found"})
		return
	case err != nil:
		fmt.Printf("error updating task: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error updating task"})
		return
	}
	c.JSON(http.StatusOK, task)
}

func (h *taskHandler) DeleteTask(c *gin.Context) {
	err := h.taskService.DeleteTask(c.Request.Context(), c.Param("id"))
	switch {
	case errors.Is(err, service.ErrInvalidID):
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid task id"})
		return
	case errors.Is(err, service.ErrTaskNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "task not found"})
		return
	case err != nil:
		fmt.Printf("error deleting task: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error deleting task"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "task deleted"})
}

func (h *taskHandler) GetAllTasks(c *gin.Context) {
	tasks, err := h.taskService.GetAllTasks(c.Request.Context())
	if err != nil {
		fmt.Printf("error getting tasks: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error getting tasks"})
		return
	}
	if tasks == nil {
		tasks = []sqlc.Task{}
	}
	c.JSON(http.StatusOK, tasks)
}

func (h *taskHandler) GetTasksFromDay(c *gin.Context) {
	tasks, err := h.taskService.GetTasksFromDay(c.Request.Context(), c.Param("day"))
	if errors.Is(err, service.ErrInvalidWeekday) {
		c.JSON(http.StatusBadRequest, gin.H{"error": "invalid weekday"})
		return
	}
	if err != nil {
		fmt.Printf("error getting tasks for weekday: %v\n", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "error getting tasks"})
		return
	}
	if tasks == nil {
		tasks = []sqlc.GetTasksByWeekdayRow{}
	}
	c.JSON(http.StatusOK, tasks)
}
