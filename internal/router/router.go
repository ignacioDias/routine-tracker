package router

import (
	"routinetracker/internal/database/sqlc"
	"routinetracker/internal/handler"

	"github.com/gin-gonic/gin"
)

type Router struct {
	engine                *gin.Engine
	taskHandler           handler.TaskHandler
	scheduledTaskHandler  handler.ScheduledTaskHandler
	taskCompletionHandler handler.TaskCompletionHandler
	calendarHandler       handler.CalendarHandler
}

func NewRouter(queries *sqlc.Queries) *Router {
	return &Router{
		engine:                gin.Default(),
		taskHandler:           handler.NewTaskHandler(queries),
		scheduledTaskHandler:  handler.NewScheduledTaskHandler(queries),
		taskCompletionHandler: handler.NewTaskCompletionHandler(queries),
		calendarHandler:       handler.NewCalendarHandler(queries),
	}
}

const apiPrefix = "/api/v1/"

func (r *Router) SetupRoutes() error {
	r.engine.StaticFile("/", "./web/index.html")
	r.engine.StaticFile("/styles.css", "./web/styles.css")
	r.engine.StaticFile("/tokens.css", "./web/tokens.css")
	r.engine.StaticFile("/base.css", "./web/base.css")
	r.engine.StaticFile("/app.js", "./web/app.js")

	r.engine.GET(apiPrefix+"tasks/day/:day", r.taskHandler.GetTasksFromDay)
	r.engine.GET(apiPrefix+"tasks", r.taskHandler.GetAllTasks)
	r.engine.POST(apiPrefix+"tasks", r.taskHandler.CreateTask)
	r.engine.PUT(apiPrefix+"tasks/:id", r.taskHandler.UpdateTask)
	r.engine.DELETE(apiPrefix+"tasks/:id", r.taskHandler.DeleteTask)

	r.engine.GET(apiPrefix+"scheduled-tasks/day/:day", r.scheduledTaskHandler.GetScheduledTasksFromDay)
	r.engine.POST(apiPrefix+"scheduled-tasks", r.scheduledTaskHandler.CreateScheduledTask)
	r.engine.PUT(apiPrefix+"scheduled-tasks/:id", r.scheduledTaskHandler.UpdateScheduledTask)
	r.engine.GET(apiPrefix+"scheduled-tasks/:id", r.scheduledTaskHandler.GetScheduledTaskByID)
	r.engine.DELETE(apiPrefix+"scheduled-tasks/:id", r.scheduledTaskHandler.DeleteScheduledTask)

	r.engine.POST(apiPrefix+"task-completions", r.taskCompletionHandler.CreateTaskCompletion)
	r.engine.GET(apiPrefix+"task-completions/date/:date", r.taskCompletionHandler.GetTaskCompletionsByDate)
	r.engine.GET(apiPrefix+"task-completions/:id", r.taskCompletionHandler.GetTaskCompletionByID)
	r.engine.PUT(apiPrefix+"task-completions/:id", r.taskCompletionHandler.UpdateTaskCompletion)
	r.engine.PATCH(apiPrefix+"task-completions/:id/toggle", r.taskCompletionHandler.ToggleTaskCompletion)
	r.engine.DELETE(apiPrefix+"task-completions/:id", r.taskCompletionHandler.DeleteTaskCompletion)

	r.engine.GET(apiPrefix+"calendar/:month", r.calendarHandler.GetTasksByMonth)

	return r.engine.Run(":8080")
}
