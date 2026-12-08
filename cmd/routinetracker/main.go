package main

import (
	"context"
	"fmt"
	"os"
	"time"

	"routinetracker/internal/database"
	"routinetracker/internal/router"
)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	databaseURL := os.Getenv("DATABASE_URL")
	if databaseURL == "" {
		return fmt.Errorf("DATABASE_URL is required")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	db, err := database.NewDatabase(ctx, databaseURL)
	if err != nil {
		return fmt.Errorf("initialize database: %w", err)
	}
	defer db.Close()

	if err := router.NewRouter(db.Queries).SetupRoutes(); err != nil {
		return fmt.Errorf("run HTTP server: %w", err)
	}
	return nil
}
