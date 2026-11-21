package models

import "time"

type ImageAsset struct {
	Src         string `json:"src"`
	Alt         string `json:"alt"`
	BlurDataURL string `json:"blurDataUrl,omitempty"`
}

type MovieSummary struct {
	ID              string      `json:"id"`
	Slug            string      `json:"slug"`
	Title           string      `json:"title"`
	OriginalTitle   string      `json:"originalTitle,omitempty"`
	Year            int         `json:"year,omitempty"`
	Quality         string      `json:"quality,omitempty"`
	ProgressPercent int         `json:"progressPercent,omitempty"`
	RemainingTime   string      `json:"remainingTime,omitempty"`
	Poster          ImageAsset  `json:"poster"`
	Backdrop        *ImageAsset `json:"backdrop,omitempty"`
	Rank            int         `json:"rank,omitempty"`
	MatchScore      int         `json:"matchScore,omitempty"`
	Rating          float64     `json:"rating,omitempty"`
	Logo            *ImageAsset `json:"logo,omitempty"`
	Genres          []string    `json:"genres,omitempty"`
	DurationLabel   string      `json:"durationLabel,omitempty"`
	ContentRating   string      `json:"contentRating,omitempty"`
	Badges          []string    `json:"badges,omitempty"`
	Country         string      `json:"country,omitempty"`
}

type HeroFeature struct {
	MovieSummary
	Description   string   `json:"description"`
	DurationLabel string   `json:"durationLabel,omitempty"`
	Genres        []string `json:"genres"`
}

type HomeSectionVariant string

const (
	VariantStandard  HomeSectionVariant = "standard"
	VariantTop10     HomeSectionVariant = "top10"
	VariantLandscape HomeSectionVariant = "landscape"
	VariantContinue  HomeSectionVariant = "continue"
	VariantSplit     HomeSectionVariant = "split"
)

type HomeSection struct {
	ID       string             `json:"id"`
	Title    string             `json:"title"`
	Subtitle string             `json:"subtitle,omitempty"`
	Variant  HomeSectionVariant `json:"variant,omitempty"`
	Items    []MovieSummary     `json:"items"`
}

type TvHomePayload struct {
	Hero        HeroFeature   `json:"hero"`
	Sections    []HomeSection `json:"sections"`
	GeneratedAt string        `json:"generatedAt"`
}

type TvSource struct {
	ID   string `json:"id"`
	Kind string `json:"kind"` // "hls" | "embed" | "file"
	URL  string `json:"url"`
}

type TvTrack struct {
	Label    string `json:"label"`
	Language string `json:"language"`
	URL      string `json:"url"`
}

type TvServerEpisode struct {
	ID        string     `json:"id"`
	Key       string     `json:"key"`
	Title     string     `json:"title"`
	Sources   []TvSource `json:"sources"`
	Subtitles []TvTrack  `json:"subtitles"`
}

type TvServer struct {
	ID       string            `json:"id"`
	Provider string            `json:"provider"`
	Label    string            `json:"label"`
	Episodes []TvServerEpisode `json:"episodes"`
}

type PersonCredit struct {
	ID        interface{} `json:"id,omitempty"`
	Name      string      `json:"name"`
	Role      string      `json:"role"` // "actor" | "director"
	Character string      `json:"character,omitempty"`
	AvatarURL string      `json:"avatarUrl,omitempty"`
}

type TvDetail struct {
	HeroFeature
	Servers       []TvServer     `json:"servers"`
	Actors        []string       `json:"actors,omitempty"`
	Directors     []string       `json:"directors,omitempty"`
	CastMembers   []PersonCredit `json:"castMembers,omitempty"`
	RelatedMovies []MovieSummary `json:"relatedMovies,omitempty"`
}

type TvUser struct {
	ID       string `json:"id"`
	Username string `json:"username"`
	Email    string `json:"email,omitempty"`
}

type TvHistory struct {
	MovieID    string `json:"movieId"`
	MovieTitle string `json:"movieTitle"`
	MovieThumb string `json:"movieThumb,omitempty"`
	Episode    string `json:"episode,omitempty"`
	Progress   int    `json:"progress"`
	Duration   int    `json:"duration"`
	ServerName string `json:"serverName,omitempty"`
}

type TvWatchlistMovie struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	ThumbURL  string `json:"thumbUrl,omitempty"`
	PosterURL string `json:"posterUrl,omitempty"`
}

type TvWatchlistEntry struct {
	MovieID string            `json:"movieId"`
	Movie   *TvWatchlistMovie `json:"movie,omitempty"`
}

type CatalogResponse struct {
	Items []MovieSummary `json:"items"`
	Page  int            `json:"page"`
}

// Device Pairing Flow
type DeviceStartResponse struct {
	DeviceCode      string `json:"deviceCode"`
	UserCode        string `json:"userCode"`
	VerificationURI string `json:"verificationUri"`
	Interval        int    `json:"interval"`
}

type DevicePollRequest struct {
	DeviceCode string `json:"deviceCode"`
}

type DevicePollResponse struct {
	Status       string `json:"status"` // "pending" | "approved" | "expired"
	AccessToken  string `json:"accessToken,omitempty"`
	RefreshToken string `json:"refreshToken,omitempty"`
}

type DeviceApproveRequest struct {
	UserCode string `json:"userCode"`
	Username string `json:"username,omitempty"`
}

type DeviceRefreshRequest struct {
	RefreshToken string `json:"refreshToken"`
}

type DeviceRefreshResponse struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
}

type DeviceGrantSession struct {
	DeviceCode string
	UserCode   string
	Status     string
	User       *TvUser
	ExpiresAt  time.Time
}
