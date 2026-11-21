package handler_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"flexphim-tv-backend/internal/handler"
	"flexphim-tv-backend/internal/models"
	"flexphim-tv-backend/internal/provider"
	"flexphim-tv-backend/internal/service"
)

func setupTestServer() http.Handler {
	movieProvider := provider.NewMovieProvider()
	backendService := service.NewBackendService()
	apiHandler := handler.NewAPIHandler(movieProvider, backendService)

	mux := http.NewServeMux()
	return handler.RegisterRoutes(mux, apiHandler)
}

func TestHealthCheck(t *testing.T) {
	router := setupTestServer()

	req := httptest.NewRequest("GET", "/health", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected status 200, got %d", w.Code)
	}

	var res map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &res); err != nil {
		t.Fatalf("failed to parse json: %v", err)
	}

	if res["status"] != "healthy" || res["engine"] != "Golang" {
		t.Fatalf("unexpected health response: %v", res)
	}
}

func TestCORSHeaders(t *testing.T) {
	router := setupTestServer()

	req := httptest.NewRequest("OPTIONS", "/api/v1/tv/home", nil)
	w := httptest.NewRecorder()
	router.ServeHTTP(w, req)

	if w.Code != http.StatusNoContent {
		t.Fatalf("expected 204 No Content for OPTIONS, got %d", w.Code)
	}

	origin := w.Header().Get("Access-Control-Allow-Origin")
	if origin != "*" {
		t.Fatalf("expected Access-Control-Allow-Origin: *, got %s", origin)
	}
}

func TestDevicePairingFlow(t *testing.T) {
	router := setupTestServer()

	// 1. Start device
	startReq := httptest.NewRequest("POST", "/api/v1/tv/device/start", nil)
	startRec := httptest.NewRecorder()
	router.ServeHTTP(startRec, startReq)

	if startRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", startRec.Code)
	}

	var startRes models.DeviceStartResponse
	if err := json.Unmarshal(startRec.Body.Bytes(), &startRes); err != nil {
		t.Fatalf("failed to decode start response: %v", err)
	}
	if startRes.DeviceCode == "" || startRes.UserCode == "" {
		t.Fatalf("empty deviceCode or userCode: %+v", startRes)
	}

	// 2. Poll initial status (should be pending)
	pollPayload, _ := json.Marshal(models.DevicePollRequest{DeviceCode: startRes.DeviceCode})
	pollReq := httptest.NewRequest("POST", "/api/v1/tv/device/poll", bytes.NewBuffer(pollPayload))
	pollRec := httptest.NewRecorder()
	router.ServeHTTP(pollRec, pollReq)

	var pollRes models.DevicePollResponse
	_ = json.Unmarshal(pollRec.Body.Bytes(), &pollRes)
	if pollRes.Status != "pending" {
		t.Fatalf("expected pending status, got %s", pollRes.Status)
	}

	// 3. User approves device code on mobile
	approvePayload, _ := json.Marshal(models.DeviceApproveRequest{UserCode: startRes.UserCode, Username: "TVViewer"})
	approveReq := httptest.NewRequest("POST", "/api/v1/tv/device/approve", bytes.NewBuffer(approvePayload))
	approveRec := httptest.NewRecorder()
	router.ServeHTTP(approveRec, approveReq)

	if approveRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on approve, got %d", approveRec.Code)
	}

	// 4. Poll again (should now be approved with tokens)
	pollReq2 := httptest.NewRequest("POST", "/api/v1/tv/device/poll", bytes.NewBuffer(pollPayload))
	pollRec2 := httptest.NewRecorder()
	router.ServeHTTP(pollRec2, pollReq2)

	var pollRes2 models.DevicePollResponse
	_ = json.Unmarshal(pollRec2.Body.Bytes(), &pollRes2)
	if pollRes2.Status != "approved" || pollRes2.AccessToken == "" {
		t.Fatalf("expected approved status with token, got %+v", pollRes2)
	}

	// 5. Test Auth Me with token
	meReq := httptest.NewRequest("GET", "/api/v1/auth/me", nil)
	meReq.Header.Set("Authorization", "Bearer "+pollRes2.AccessToken)
	meRec := httptest.NewRecorder()
	router.ServeHTTP(meRec, meReq)

	if meRec.Code != http.StatusOK {
		t.Fatalf("expected 200 on /api/v1/auth/me, got %d", meRec.Code)
	}
	var user models.TvUser
	_ = json.Unmarshal(meRec.Body.Bytes(), &user)
	if user.Username != "TVViewer" {
		t.Fatalf("expected username TVViewer, got %s", user.Username)
	}
}

func TestWatchHistoryAndWatchlist(t *testing.T) {
	router := setupTestServer()

	// 1. Put History
	historyItem := models.TvHistory{
		MovieID:    "movie-123",
		MovieTitle: "Phim Hay 2026",
		Episode:    "tap-1",
		Progress:   450,
		Duration:   1800,
	}
	body, _ := json.Marshal(historyItem)
	putReq := httptest.NewRequest("PUT", "/api/v1/users/me/watch-history", bytes.NewBuffer(body))
	putRec := httptest.NewRecorder()
	router.ServeHTTP(putRec, putReq)

	if putRec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", putRec.Code)
	}

	// 2. Get History
	getReq := httptest.NewRequest("GET", "/api/v1/users/me/watch-history", nil)
	getRec := httptest.NewRecorder()
	router.ServeHTTP(getRec, getReq)

	var list []models.TvHistory
	_ = json.Unmarshal(getRec.Body.Bytes(), &list)
	if len(list) == 0 || list[0].MovieID != "movie-123" {
		t.Fatalf("expected history with movie-123, got %+v", list)
	}

	// 3. Remove History
	delReq := httptest.NewRequest("DELETE", "/api/v1/users/me/watch-history?movieId=movie-123", nil)
	delRec := httptest.NewRecorder()
	router.ServeHTTP(delRec, delReq)

	// Verify empty
	getReq2 := httptest.NewRequest("GET", "/api/v1/users/me/watch-history", nil)
	getRec2 := httptest.NewRecorder()
	router.ServeHTTP(getRec2, getReq2)
	var list2 []models.TvHistory
	_ = json.Unmarshal(getRec2.Body.Bytes(), &list2)
	if len(list2) != 0 {
		t.Fatalf("expected empty history after delete, got %d items", len(list2))
	}
}
