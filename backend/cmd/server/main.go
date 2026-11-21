package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"flexphim-tv-backend/internal/handler"
	"flexphim-tv-backend/internal/provider"
	"flexphim-tv-backend/internal/service"
)

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	movieProvider := provider.NewMovieProvider()
	backendService := service.NewBackendService()
	apiHandler := handler.NewAPIHandler(movieProvider, backendService)

	mux := http.NewServeMux()
	router := handler.RegisterRoutes(mux, apiHandler)

	server := &http.Server{
		Addr:         ":" + port,
		Handler:      router,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		log.Printf("🚀 FlexPhim TV Golang Backend running on http://0.0.0.0:%s", port)
		log.Printf("   • Health: http://localhost:%s/health", port)
		log.Printf("   • TV Home: http://localhost:%s/api/v1/tv/home", port)
		log.Printf("   • TV Catalog: http://localhost:%s/api/v1/tv/catalog", port)
		log.Printf("   • Device Flow: http://localhost:%s/api/v1/tv/device/start", port)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("Server listen error: %v", err)
		}
	}()

	// Graceful shutdown
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit
	log.Println("Shutting down FlexPhim TV backend server...")

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		log.Fatalf("Server forced to shutdown: %v", err)
	}
	fmt.Println("Server exited cleanly.")
}
