package handler

import (
	"encoding/json"
	"net/http"
	"strconv"
	"strings"

	"flexphim-tv-backend/internal/models"
	"flexphim-tv-backend/internal/provider"
	"flexphim-tv-backend/internal/service"
)

type APIHandler struct {
	movies  *provider.MovieProvider
	backend *service.BackendService
}

func NewAPIHandler(movies *provider.MovieProvider, backend *service.BackendService) *APIHandler {
	return &APIHandler{
		movies:  movies,
		backend: backend,
	}
}

func sendJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func sendError(w http.ResponseWriter, status int, message string) {
	sendJSON(w, status, map[string]string{"error": message})
}

func (h *APIHandler) HealthCheck(w http.ResponseWriter, r *http.Request) {
	sendJSON(w, http.StatusOK, map[string]interface{}{
		"status":  "healthy",
		"service": "FlexPhim TV Backend",
		"engine":  "Golang",
		"version": "1.0.0",
	})
}

func (h *APIHandler) GetHome(w http.ResponseWriter, r *http.Request) {
	payload, err := h.movies.GetHomePayload()
	if err != nil {
		sendError(w, http.StatusBadGateway, "Không thể tải danh mục trang chủ: "+err.Error())
		return
	}
	sendJSON(w, http.StatusOK, payload)
}

func (h *APIHandler) GetMovieDetail(w http.ResponseWriter, r *http.Request) {
	// Path format: /api/v1/tv/movies/{slug}
	parts := strings.Split(r.URL.Path, "/")
	if len(parts) < 6 {
		sendError(w, http.StatusBadRequest, "Thiếu định danh phim (slug)")
		return
	}
	slug := parts[len(parts)-1]
	if slug == "" {
		sendError(w, http.StatusBadRequest, "Slug phim không hợp lệ")
		return
	}

	detail, err := h.movies.GetDetail(slug)
	if err != nil {
		sendError(w, http.StatusNotFound, "Không tìm thấy thông tin phim: "+err.Error())
		return
	}
	sendJSON(w, http.StatusOK, detail)
}

func (h *APIHandler) GetCatalog(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	kind := r.URL.Query().Get("kind")
	if kind == "" {
		kind = "latest"
	}
	pageStr := r.URL.Query().Get("page")
	page := 1
	if p, err := strconv.Atoi(pageStr); err == nil && p > 0 {
		page = p
	}

	items, err := h.movies.GetCatalog(kind, q, page)
	if err != nil {
		sendError(w, http.StatusBadGateway, "Không thể tải danh mục: "+err.Error())
		return
	}
	sendJSON(w, http.StatusOK, models.CatalogResponse{
		Items: items,
		Page:  page,
	})
}

// Device Pairing Handlers
func (h *APIHandler) StartDevice(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	res := h.backend.StartDeviceFlow("https://flexphim.top/tv/activate")
	sendJSON(w, http.StatusOK, res)
}

func (h *APIHandler) PollDevice(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var req models.DevicePollRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.DeviceCode == "" {
		sendError(w, http.StatusBadRequest, "Mã thiết bị không hợp lệ")
		return
	}

	res := h.backend.PollDevice(req.DeviceCode)
	sendJSON(w, http.StatusOK, res)
}

func (h *APIHandler) ApproveDevice(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var req models.DeviceApproveRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.UserCode == "" {
		sendError(w, http.StatusBadRequest, "Mã người dùng không hợp lệ")
		return
	}

	ok := h.backend.ApproveDevice(req.UserCode, req.Username)
	if !ok {
		sendError(w, http.StatusBadRequest, "Mã xác nhận không tồn tại hoặc đã hết hạn")
		return
	}
	sendJSON(w, http.StatusOK, map[string]string{"message": "Đã ghép nối thiết bị thành công"})
}

func (h *APIHandler) RefreshSession(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
		return
	}
	var req models.DeviceRefreshRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.RefreshToken == "" {
		sendError(w, http.StatusBadRequest, "Refresh token không hợp lệ")
		return
	}

	access, refresh, ok := h.backend.RefreshSession(req.RefreshToken)
	if !ok {
		sendError(w, http.StatusUnauthorized, "Phiên đăng nhập đã hết hạn")
		return
	}
	sendJSON(w, http.StatusOK, models.DeviceRefreshResponse{
		AccessToken:  access,
		RefreshToken: refresh,
	})
}

func (h *APIHandler) getAuthorizedUser(r *http.Request) *models.TvUser {
	token := r.Header.Get("Authorization")
	if token == "" {
		return nil
	}
	return h.backend.GetUserByToken(token)
}

func (h *APIHandler) GetMe(w http.ResponseWriter, r *http.Request) {
	user := h.getAuthorizedUser(r)
	if user == nil {
		sendError(w, http.StatusUnauthorized, "Chưa đăng nhập")
		return
	}
	sendJSON(w, http.StatusOK, user)
}

func (h *APIHandler) Logout(w http.ResponseWriter, r *http.Request) {
	sendJSON(w, http.StatusOK, map[string]string{"message": "Đã đăng xuất"})
}

// Watch History
func (h *APIHandler) HandleWatchHistory(w http.ResponseWriter, r *http.Request) {
	user := h.getAuthorizedUser(r)
	userID := "guest"
	if user != nil {
		userID = user.ID
	}

	switch r.Method {
	case http.MethodGet:
		hist := h.backend.GetWatchHistory(userID)
		sendJSON(w, http.StatusOK, hist)

	case http.MethodPut:
		// Check if it's remove endpoint
		if strings.HasSuffix(r.URL.Path, "/remove") {
			var body struct {
				MovieID string `json:"movieId"`
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err == nil && body.MovieID != "" {
				h.backend.RemoveWatchHistory(userID, body.MovieID)
			}
			sendJSON(w, http.StatusOK, map[string]string{"message": "Đã xóa lịch sử"})
			return
		}

		var item models.TvHistory
		if err := json.NewDecoder(r.Body).Decode(&item); err != nil || item.MovieID == "" {
			sendError(w, http.StatusBadRequest, "Dữ liệu lịch sử không hợp lệ")
			return
		}
		h.backend.SaveWatchHistory(userID, item)
		sendJSON(w, http.StatusOK, item)

	case http.MethodDelete:
		movieID := r.URL.Query().Get("movieId")
		if movieID != "" {
			h.backend.RemoveWatchHistory(userID, movieID)
		}
		sendJSON(w, http.StatusOK, map[string]string{"message": "Đã xóa lịch sử"})

	default:
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// Watchlist
func (h *APIHandler) HandleWatchlist(w http.ResponseWriter, r *http.Request) {
	user := h.getAuthorizedUser(r)
	userID := "guest"
	if user != nil {
		userID = user.ID
	}

	switch r.Method {
	case http.MethodGet:
		wl := h.backend.GetWatchlist(userID)
		sendJSON(w, http.StatusOK, wl)

	case http.MethodPut:
		if strings.HasSuffix(r.URL.Path, "/remove") {
			var body struct {
				MovieID string `json:"movieId"`
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err == nil && body.MovieID != "" {
				h.backend.RemoveWatchlist(userID, body.MovieID)
			}
			sendJSON(w, http.StatusOK, map[string]string{"message": "Đã xóa khỏi danh sách xem sau"})
			return
		}

		var body struct {
			MovieID  string `json:"movieId"`
			Title    string `json:"title"`
			ThumbURL string `json:"thumbUrl"`
		}
		if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.MovieID == "" {
			sendError(w, http.StatusBadRequest, "Dữ liệu xem sau không hợp lệ")
			return
		}
		h.backend.AddWatchlist(userID, body.MovieID, body.Title, body.ThumbURL)
		sendJSON(w, http.StatusOK, map[string]string{"message": "Đã lưu vào danh sách xem sau"})

	default:
		sendError(w, http.StatusMethodNotAllowed, "Method not allowed")
	}
}

// RegisterRoutes binds all endpoints with CORS wrapper
func RegisterRoutes(mux *http.ServeMux, h *APIHandler) http.Handler {
	mux.HandleFunc("/health", h.HealthCheck)
	mux.HandleFunc("/api/v1/health", h.HealthCheck)

	// TV App Endpoints
	mux.HandleFunc("/api/v1/tv/home", h.GetHome)
	mux.HandleFunc("/api/v1/tv/catalog", h.GetCatalog)
	mux.HandleFunc("/api/v1/tv/movies/", h.GetMovieDetail)

	// Device Flow Endpoints
	mux.HandleFunc("/api/v1/tv/device/start", h.StartDevice)
	mux.HandleFunc("/api/v1/tv/device/poll", h.PollDevice)
	mux.HandleFunc("/api/v1/tv/device/approve", h.ApproveDevice)
	mux.HandleFunc("/api/v1/tv/device/refresh", h.RefreshSession)

	// Auth Endpoints
	mux.HandleFunc("/api/v1/auth/me", h.GetMe)
	mux.HandleFunc("/api/v1/auth/logout", h.Logout)

	// User Library Endpoints
	mux.HandleFunc("/api/v1/users/me/watch-history", h.HandleWatchHistory)
	mux.HandleFunc("/api/v1/users/me/watch-history/remove", h.HandleWatchHistory)
	mux.HandleFunc("/api/v1/users/me/watchlist", h.HandleWatchlist)
	mux.HandleFunc("/api/v1/users/me/watchlist/remove", h.HandleWatchlist)

	// Global CORS & Logging Middleware
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept, X-Request-ID")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}

		mux.ServeHTTP(w, r)
	})
}
