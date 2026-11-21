package provider

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"

	"flexphim-tv-backend/internal/models"
)

type CacheEntry struct {
	Data      interface{}
	ExpiresAt time.Time
}

type MovieProvider struct {
	client     *http.Client
	cacheMutex sync.RWMutex
	cache      map[string]CacheEntry
}

func NewMovieProvider() *MovieProvider {
	return &MovieProvider{
		client: &http.Client{
			Timeout: 10 * time.Second,
		},
		cache: make(map[string]CacheEntry),
	}
}

func (p *MovieProvider) getFromCache(key string) (interface{}, bool) {
	p.cacheMutex.RLock()
	defer p.cacheMutex.RUnlock()
	entry, exists := p.cache[key]
	if !exists || time.Now().After(entry.ExpiresAt) {
		return nil, false
	}
	return entry.Data, true
}

func (p *MovieProvider) setCache(key string, data interface{}, ttl time.Duration) {
	p.cacheMutex.Lock()
	defer p.cacheMutex.Unlock()
	p.cache[key] = CacheEntry{
		Data:      data,
		ExpiresAt: time.Now().Add(ttl),
	}
}

func cleanCDNUrl(rawUrl, cdn string) string {
	if rawUrl == "" {
		return ""
	}
	if strings.HasPrefix(rawUrl, "http://") || strings.HasPrefix(rawUrl, "https://") {
		return rawUrl
	}
	cleanBase := strings.TrimRight(cdn, "/")
	cleanPath := strings.TrimLeft(rawUrl, "/")
	return fmt.Sprintf("%s/%s", cleanBase, cleanPath)
}

func stripHTML(input string) string {
	re := regexp.MustCompile(`<[^>]*>`)
	return strings.TrimSpace(re.ReplaceAllString(input, ""))
}

// KKPhim JSON structures
type kkListResponse struct {
	Status bool `json:"status"`
	Data   struct {
		AppDomainCDNImage string                   `json:"APP_DOMAIN_CDN_IMAGE"`
		Items             []map[string]interface{} `json:"items"`
	} `json:"data"`
}

type kkDetailResponse struct {
	Status   bool                   `json:"status"`
	Movie    map[string]interface{} `json:"movie"`
	Episodes []struct {
		ServerName string `json:"server_name"`
		ServerData []struct {
			Name      string `json:"name"`
			Slug      string `json:"slug"`
			LinkM3U8  string `json:"link_m3u8"`
			LinkEmbed string `json:"link_embed"`
		} `json:"server_data"`
	} `json:"episodes"`
}

func (p *MovieProvider) normalizeKKItem(item map[string]interface{}, cdn string) models.MovieSummary {
	title, _ := item["name"].(string)
	if title == "" {
		title, _ = item["title"].(string)
	}
	if title == "" {
		title = "Phim"
	}

	slug, _ := item["slug"].(string)
	id, _ := item["_id"].(string)
	if id == "" {
		id = slug
	}

	posterURL, _ := item["poster_url"].(string)
	if posterURL == "" {
		posterURL, _ = item["thumb_url"].(string)
	}
	thumbURL, _ := item["thumb_url"].(string)
	if thumbURL == "" {
		thumbURL, _ = item["poster_url"].(string)
	}

	posterSrc := cleanCDNUrl(posterURL, cdn)
	backdropSrc := cleanCDNUrl(thumbURL, cdn)

	originName, _ := item["origin_name"].(string)
	if originName == "" {
		originName, _ = item["original_name"].(string)
	}

	quality, _ := item["quality"].(string)
	if quality == "" {
		quality = "FHD"
	}

	var year int
	if y, ok := item["year"].(float64); ok {
		year = int(y)
	}

	var genres []string
	if catRaw, ok := item["category"].([]interface{}); ok {
		for _, c := range catRaw {
			if str, isStr := c.(string); isStr && str != "" {
				genres = append(genres, str)
			} else if m, isMap := c.(map[string]interface{}); isMap {
				if n, ok := m["name"].(string); ok && n != "" {
					genres = append(genres, n)
				}
			}
		}
	}

	var backdrop *models.ImageAsset
	if backdropSrc != "" {
		backdrop = &models.ImageAsset{Src: backdropSrc, Alt: title}
	}

	return models.MovieSummary{
		ID:            id,
		Slug:          slug,
		Title:         title,
		OriginalTitle: originName,
		Year:          year,
		Quality:       quality,
		Poster: models.ImageAsset{
			Src: posterSrc,
			Alt: title,
		},
		Backdrop:   backdrop,
		MatchScore: 98,
		Genres:     genres,
	}
}

func (p *MovieProvider) GetCatalog(kind, q string, page int) ([]models.MovieSummary, error) {
	cacheKey := fmt.Sprintf("catalog:%s:%s:%d", kind, q, page)
	if cached, ok := p.getFromCache(cacheKey); ok {
		return cached.([]models.MovieSummary), nil
	}

	var targetURL string
	if q != "" {
		targetURL = fmt.Sprintf("https://phimapi.com/v1/api/tim-kiem?keyword=%s&page=%d&limit=32", url.QueryEscape(q), page)
	} else {
		switch kind {
		case "series":
			targetURL = fmt.Sprintf("https://phimapi.com/v1/api/danh-sach/phim-bo?page=%d&limit=24", page)
		case "single":
			targetURL = fmt.Sprintf("https://phimapi.com/v1/api/danh-sach/phim-le?page=%d&limit=24", page)
		case "anime":
			targetURL = fmt.Sprintf("https://phimapi.com/v1/api/danh-sach/hoat-hinh?page=%d&limit=24", page)
		default:
			targetURL = fmt.Sprintf("https://phimapi.com/danh-sach/phim-moi-cap-nhat?page=%d", page)
		}
	}

	req, err := http.NewRequest("GET", targetURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")

	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("provider returned status %d", resp.StatusCode)
	}

	var result kkListResponse
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, err
	}

	cdn := result.Data.AppDomainCDNImage
	if cdn == "" {
		cdn = "https://phimimg.com"
	}

	var items []models.MovieSummary
	for _, item := range result.Data.Items {
		items = append(items, p.normalizeKKItem(item, cdn))
	}

	p.setCache(cacheKey, items, 5*time.Minute)
	return items, nil
}

func (p *MovieProvider) GetDetail(slug string) (*models.TvDetail, error) {
	cacheKey := fmt.Sprintf("detail:%s", slug)
	if cached, ok := p.getFromCache(cacheKey); ok {
		return cached.(*models.TvDetail), nil
	}

	targetURL := fmt.Sprintf("https://phimapi.com/phim/%s", url.PathEscape(slug))
	req, err := http.NewRequest("GET", targetURL, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/json")

	resp, err := p.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("detail request failed with status %d", resp.StatusCode)
	}

	var jsonResult kkDetailResponse
	if err := json.NewDecoder(resp.Body).Decode(&jsonResult); err != nil {
		return nil, err
	}

	m := jsonResult.Movie
	if m == nil {
		return nil, fmt.Errorf("movie detail not found")
	}

	summary := p.normalizeKKItem(m, "https://phimimg.com")
	desc, _ := m["content"].(string)
	duration, _ := m["time"].(string)

	var servers []models.TvServer
	for sIdx, s := range jsonResult.Episodes {
		srvName := s.ServerName
		if srvName == "" {
			srvName = fmt.Sprintf("Nguồn #%d", sIdx+1)
		}
		var episodes []models.TvServerEpisode
		for eIdx, ep := range s.ServerData {
			key := ep.Slug
			if key == "" {
				key = fmt.Sprintf("tap-%d", eIdx+1)
			}
			var sources []models.TvSource
			if ep.LinkM3U8 != "" {
				sources = append(sources, models.TvSource{
					ID:   fmt.Sprintf("%s-%s-hls", slug, key),
					Kind: "hls",
					URL:  ep.LinkM3U8,
				})
			}
			if ep.LinkEmbed != "" {
				sources = append(sources, models.TvSource{
					ID:   fmt.Sprintf("%s-%s-embed", slug, key),
					Kind: "embed",
					URL:  ep.LinkEmbed,
				})
			}
			if len(sources) > 0 {
				episodes = append(episodes, models.TvServerEpisode{
					ID:        fmt.Sprintf("%s-%s", slug, key),
					Key:       key,
					Title:     ep.Name,
					Sources:   sources,
					Subtitles: []models.TvTrack{},
				})
			}
		}
		if len(episodes) > 0 {
			servers = append(servers, models.TvServer{
				ID:       fmt.Sprintf("kkphim-%d", sIdx+1),
				Provider: "kkphim",
				Label:    srvName,
				Episodes: episodes,
			})
		}
	}

	// Related movies
	related, _ := p.GetCatalog("latest", "", 1)
	var filteredRelated []models.MovieSummary
	for _, it := range related {
		if it.Slug != slug {
			filteredRelated = append(filteredRelated, it)
			if len(filteredRelated) >= 12 {
				break
			}
		}
	}

	detail := &models.TvDetail{
		HeroFeature: models.HeroFeature{
			MovieSummary:  summary,
			Description:   stripHTML(desc),
			DurationLabel: duration,
			Genres:        summary.Genres,
		},
		Servers:       servers,
		RelatedMovies: filteredRelated,
	}

	p.setCache(cacheKey, detail, 10*time.Minute)
	return detail, nil
}

func (p *MovieProvider) GetHomePayload() (*models.TvHomePayload, error) {
	cacheKey := "home:payload"
	if cached, ok := p.getFromCache(cacheKey); ok {
		return cached.(*models.TvHomePayload), nil
	}

	var wg sync.WaitGroup
	var latest, series, single, anime []models.MovieSummary
	var latestErr, seriesErr, singleErr, animeErr error

	wg.Add(4)
	go func() {
		defer wg.Done()
		latest, latestErr = p.GetCatalog("latest", "", 1)
	}()
	go func() {
		defer wg.Done()
		series, seriesErr = p.GetCatalog("series", "", 1)
	}()
	go func() {
		defer wg.Done()
		single, singleErr = p.GetCatalog("single", "", 1)
	}()
	go func() {
		defer wg.Done()
		anime, animeErr = p.GetCatalog("anime", "", 1)
	}()
	wg.Wait()

	if latestErr != nil && len(latest) == 0 {
		return nil, fmt.Errorf("failed to fetch home catalog: %v", latestErr)
	}

	heroItem := latest[0]
	hero := models.HeroFeature{
		MovieSummary:  heroItem,
		Description:   "Đắm chìm vào thế giới điện ảnh đỉnh cao với chất lượng hình ảnh sắc nét chuẩn TV trên FlexPhim.",
		DurationLabel: "Full HD",
		Genres:        heroItem.Genres,
	}

	var sections []models.HomeSection

	// 1. Top 10 Rail: 16:9 Landscape with rank 1-10
	if len(latest) >= 10 {
		top10Items := make([]models.MovieSummary, 10)
		for i := 0; i < 10; i++ {
			it := latest[i]
			it.Rank = i + 1
			top10Items[i] = it
		}
		sections = append(sections, models.HomeSection{
			ID:       "top-10",
			Title:    "Top 10 phim thịnh hành hôm nay",
			Subtitle: "Bảng xếp hạng phim được xem nhiều nhất tuần qua",
			Variant:  models.VariantTop10,
			Items:    top10Items,
		})
	}

	// 2. Split Lockup Rail: 16:9 Split with 2:3 poster left
	if seriesErr == nil && len(series) >= 4 {
		sections = append(sections, models.HomeSection{
			ID:       "series",
			Title:    "Phim bộ đặc sắc",
			Subtitle: "Bộ sưu tập phim dài tập chọn lọc",
			Variant:  models.VariantSplit,
			Items:    series,
		})
	}

	// 3. Landscape Rail: 16:9 Full-Bleed
	if len(latest) > 10 {
		landscapeItems := latest[10:]
		if len(landscapeItems) > 12 {
			landscapeItems = landscapeItems[:12]
		}
		sections = append(sections, models.HomeSection{
			ID:       "landscape-trending",
			Title:    "Điện ảnh mới cập nhật",
			Subtitle: "Định dạng góc rộng 16:9 chất lượng cao",
			Variant:  models.VariantLandscape,
			Items:    landscapeItems,
		})
	}

	// 4. Portrait Standard Rails: 2:3 Classic
	if singleErr == nil && len(single) > 0 {
		sections = append(sections, models.HomeSection{
			ID:      "single",
			Title:   "Phim lẻ chọn lọc",
			Variant: models.VariantStandard,
			Items:   single,
		})
	}

	if animeErr == nil && len(anime) > 0 {
		sections = append(sections, models.HomeSection{
			ID:      "anime",
			Title:   "Anime & Hoạt hình",
			Variant: models.VariantStandard,
			Items:   anime,
		})
	}

	payload := &models.TvHomePayload{
		Hero:        hero,
		Sections:    sections,
		GeneratedAt: time.Now().UTC().Format(time.RFC3339),
	}

	p.setCache(cacheKey, payload, 5*time.Minute)
	return payload, nil
}
