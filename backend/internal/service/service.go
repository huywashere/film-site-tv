package service

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
	"sync"
	"time"

	"flexphim-tv-backend/internal/models"
)

type BackendService struct {
	mu             sync.RWMutex
	deviceSessions map[string]*models.DeviceGrantSession // key: deviceCode
	userCodeMap    map[string]string                    // userCode -> deviceCode
	users          map[string]*models.TvUser             // token -> user
	histories      map[string][]models.TvHistory         // userID -> history
	watchlists     map[string][]models.TvWatchlistEntry  // userID -> watchlist
}

func NewBackendService() *BackendService {
	s := &BackendService{
		deviceSessions: make(map[string]*models.DeviceGrantSession),
		userCodeMap:    make(map[string]string),
		users:          make(map[string]*models.TvUser),
		histories:      make(map[string][]models.TvHistory),
		watchlists:     make(map[string][]models.TvWatchlistEntry),
	}

	// Seed demo user for testing
	demoUser := &models.TvUser{
		ID:       "user-demo-1",
		Username: "FlexPhimVIP",
		Email:    "vip@flexphim.top",
	}
	s.users["token-demo-1"] = demoUser

	// Background cleaner for expired sessions
	go func() {
		for {
			time.Sleep(1 * time.Minute)
			s.cleanExpiredSessions()
		}
	}()

	return s
}

func (s *BackendService) cleanExpiredSessions() {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	for dCode, sess := range s.deviceSessions {
		if now.After(sess.ExpiresAt) {
			delete(s.userCodeMap, sess.UserCode)
			delete(s.deviceSessions, dCode)
		}
	}
}

func generateRandomHex(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func generateUserCode() string {
	chars := "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
	var sb strings.Builder
	for i := 0; i < 6; i++ {
		idx, _ := rand.Int(rand.Reader, big.NewInt(int64(len(chars))))
		sb.WriteByte(chars[idx.Int64()])
	}
	return sb.String()
}

func (s *BackendService) StartDeviceFlow(verificationBaseURI string) models.DeviceStartResponse {
	s.mu.Lock()
	defer s.mu.Unlock()

	deviceCode := generateRandomHex(16)
	userCode := generateUserCode()

	sess := &models.DeviceGrantSession{
		DeviceCode: deviceCode,
		UserCode:   userCode,
		Status:     "pending",
		ExpiresAt:  time.Now().Add(10 * time.Minute),
	}

	s.deviceSessions[deviceCode] = sess
	s.userCodeMap[userCode] = deviceCode

	uri := verificationBaseURI
	if uri == "" {
		uri = "https://flexphim.top/tv/activate"
	}

	return models.DeviceStartResponse{
		DeviceCode:      deviceCode,
		UserCode:        userCode,
		VerificationURI: uri,
		Interval:        5,
	}
}

func (s *BackendService) PollDevice(deviceCode string) models.DevicePollResponse {
	s.mu.RLock()
	defer s.mu.RUnlock()

	sess, exists := s.deviceSessions[deviceCode]
	if !exists || time.Now().After(sess.ExpiresAt) {
		return models.DevicePollResponse{Status: "expired"}
	}

	if sess.Status == "approved" && sess.User != nil {
		token := fmt.Sprintf("token-%s", generateRandomHex(16))
		refreshToken := fmt.Sprintf("ref-%s", generateRandomHex(16))

		// Lock to register user token
		s.mu.RUnlock()
		s.mu.Lock()
		s.users[token] = sess.User
		s.users[refreshToken] = sess.User
		s.mu.Unlock()
		s.mu.RLock()

		return models.DevicePollResponse{
			Status:       "approved",
			AccessToken:  token,
			RefreshToken: refreshToken,
		}
	}

	return models.DevicePollResponse{Status: "pending"}
}

func (s *BackendService) ApproveDevice(userCode string, username string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()

	cleanCode := strings.ToUpper(strings.TrimSpace(userCode))
	deviceCode, exists := s.userCodeMap[cleanCode]
	if !exists {
		return false
	}

	sess, exists := s.deviceSessions[deviceCode]
	if !exists || time.Now().After(sess.ExpiresAt) {
		return false
	}

	if username == "" {
		username = "FlexPhimVIP"
	}

	sess.Status = "approved"
	sess.User = &models.TvUser{
		ID:       fmt.Sprintf("user-%s", generateRandomHex(6)),
		Username: username,
		Email:    fmt.Sprintf("%s@flexphim.top", strings.ToLower(username)),
	}

	return true
}

func (s *BackendService) RefreshSession(refreshToken string) (string, string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	user, exists := s.users[refreshToken]
	if !exists {
		return "", "", false
	}

	newToken := fmt.Sprintf("token-%s", generateRandomHex(16))
	newRef := fmt.Sprintf("ref-%s", generateRandomHex(16))

	s.users[newToken] = user
	s.users[newRef] = user

	return newToken, newRef, true
}

func (s *BackendService) GetUserByToken(token string) *models.TvUser {
	s.mu.RLock()
	defer s.mu.RUnlock()
	cleanToken := strings.TrimPrefix(token, "Bearer ")
	return s.users[cleanToken]
}

func (s *BackendService) GetWatchHistory(userID string) []models.TvHistory {
	s.mu.RLock()
	defer s.mu.RUnlock()
	h := s.histories[userID]
	if h == nil {
		return []models.TvHistory{}
	}
	return h
}

func (s *BackendService) SaveWatchHistory(userID string, item models.TvHistory) {
	s.mu.Lock()
	defer s.mu.Unlock()

	existing := s.histories[userID]
	var updated []models.TvHistory
	updated = append(updated, item)
	for _, it := range existing {
		if it.MovieID != item.MovieID || it.Episode != item.Episode {
			updated = append(updated, it)
		}
	}
	if len(updated) > 50 {
		updated = updated[:50]
	}
	s.histories[userID] = updated
}

func (s *BackendService) RemoveWatchHistory(userID string, movieID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	existing := s.histories[userID]
	var filtered []models.TvHistory
	for _, it := range existing {
		if it.MovieID != movieID {
			filtered = append(filtered, it)
		}
	}
	s.histories[userID] = filtered
}

func (s *BackendService) GetWatchlist(userID string) []models.TvWatchlistEntry {
	s.mu.RLock()
	defer s.mu.RUnlock()
	w := s.watchlists[userID]
	if w == nil {
		return []models.TvWatchlistEntry{}
	}
	return w
}

func (s *BackendService) AddWatchlist(userID string, movieID, title, thumbURL string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	existing := s.watchlists[userID]
	for _, it := range existing {
		if it.MovieID == movieID {
			return
		}
	}
	entry := models.TvWatchlistEntry{
		MovieID: movieID,
		Movie: &models.TvWatchlistMovie{
			ID:       movieID,
			Title:    title,
			ThumbURL: thumbURL,
		},
	}
	s.watchlists[userID] = append([]models.TvWatchlistEntry{entry}, existing...)
}

func (s *BackendService) RemoveWatchlist(userID string, movieID string) {
	s.mu.Lock()
	defer s.mu.Unlock()

	existing := s.watchlists[userID]
	var filtered []models.TvWatchlistEntry
	for _, it := range existing {
		if it.MovieID != movieID {
			filtered = append(filtered, it)
		}
	}
	s.watchlists[userID] = filtered
}
