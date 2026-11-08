import { useState } from 'react';
import type { TvDetail, TvServer } from '@netphim/tv-contracts';
import { ArrowLeft, BookmarkSimple, Check, Play, Sparkle } from '@phosphor-icons/react';
import { useTvOverlayTrap } from '../hooks/use-tv-overlay-trap';
import { optimizeImageUrl } from '../data/image-optimizer';

export function MovieDetail({
  movie,
  onClose,
  onPlay,
  onSave,
}: {
  movie: TvDetail;
  onClose: () => void;
  onPlay: (server: TvServer, episode?: number) => void;
  onSave: () => void;
}) {
  useTvOverlayTrap(onClose);
  const [serverId, setServerId] = useState(movie.servers[0]?.id);
  const [saved, setSaved] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const server = movie.servers.find((item) => item.id === serverId) ?? movie.servers[0];
  const rawBackdrop = movie.backdrop?.src ?? movie.poster.src;
  const optimizedBackdrop = optimizeImageUrl(rawBackdrop, { width: 1280, quality: 85, format: 'webp' });
  const activeBackdrop = useFallback ? rawBackdrop : optimizedBackdrop;

  const handleSave = () => {
    setSaved(true);
    onSave();
  };

  return (
    <div
      className="tv-fullscreen-overlay tv-detail-showcase"
      role="dialog"
      aria-modal="true"
      aria-label="Chi tiết phim"
      data-tv-focus-scope="true"
    >
      {/* Full-bleed Cinematic Backdrop & Vignette */}
      <img
        className="tv-detail-backdrop-image"
        src={activeBackdrop}
        alt={movie.title}
        fetchPriority="high"
        onError={() => setUseFallback(true)}
      />
      <div className="tv-detail-vignette" />
      <div className="tv-detail-ambient-glow" />

      {/* Main Content Area */}
      <div className="tv-detail-content">
        {/* Navigation Bar Overlay */}
        <header className="tv-detail-nav">
          <button
            type="button"
            className="secondary-button tv-btn-back"
            data-tv-focusable="true"
            data-focus-id="detail-back"
            data-focus-row="0"
            onClick={onClose}
          >
            <ArrowLeft weight="bold" />
            <span>Quay lại</span>
          </button>

          <div className="tv-detail-breadcrumb">
            <span className="tv-breadcrumb-brand">FLEXPHIM TV</span>
            <span className="tv-breadcrumb-sep">/</span>
            <span className="tv-breadcrumb-category">{movie.genres[0] || 'Phim'}</span>
          </div>
        </header>

        {/* Hero Showcase Information */}
        <div className="tv-detail-hero">
          <div className="tv-detail-ribbon">
            <Sparkle weight="fill" className="tv-ribbon-sparkle" />
            <span>FLEXPHIM CINEMA EXCLUSIVE</span>
          </div>

          <h1 className="tv-detail-title">{movie.title}</h1>
          {movie.originalTitle && <p className="tv-detail-original-title">{movie.originalTitle}</p>}

          {/* Badges & Cinematic Metadata */}
          <div className="tv-detail-metadata">
            <span className="tv-badge-match">98% Phù hợp</span>
            {movie.year && <span className="tv-meta-year">{movie.year}</span>}
            <span className="tv-badge-quality">{movie.quality || '4K ULTRA HD'}</span>
            <span className="tv-badge-audio">DOLBY ATMOS 5.1</span>
            <span className="tv-badge-age">T16</span>
            {server && <span className="tv-meta-ep-count">{server.episodes.length} Tập</span>}
          </div>

          {movie.genres.length > 0 && (
            <div className="tv-detail-genres">
              {movie.genres.map((genre) => (
                <span key={genre} className="tv-genre-pill">
                  {genre}
                </span>
              ))}
            </div>
          )}

          <p className="tv-detail-synopsis">
            {movie.description || 'Nội dung bộ phim đang được cập nhật.'}
          </p>

          {/* Main Action Buttons */}
          <div className="tv-detail-actions">
            <button
              type="button"
              className="primary-button tv-btn-play-hero"
              data-tv-focusable="true"
              data-focus-id="detail-play-primary"
              data-focus-row="1"
              onClick={() => {
                if (server) onPlay(server, 0);
              }}
            >
              <Play weight="fill" />
              <span>Xem ngay {server && server.episodes.length > 1 ? 'Tập 1' : ''}</span>
            </button>

            <button
              type="button"
              className="secondary-button tv-btn-save"
              data-tv-focusable="true"
              data-focus-id="detail-save"
              data-focus-row="1"
              onClick={handleSave}
            >
              {saved ? <Check weight="bold" /> : <BookmarkSimple weight="bold" />}
              <span>{saved ? 'Đã lưu xem sau' : 'Thêm vào xem sau'}</span>
            </button>
          </div>
        </div>

        {/* Server & Source Selection */}
        {movie.servers.length > 0 && (
          <div className="tv-detail-section tv-sources-section">
            <h2 className="tv-section-title">
              <span>Nguồn Phát & Bản Dịch</span>
              <small className="tv-section-subtitle">
                {movie.servers.length} nguồn khả dụng · Chọn nguồn ổn định nhất
              </small>
            </h2>

            <div className="tv-source-tabs">
              {movie.servers.map((item) => {
                const isSelected = item.id === serverId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`secondary-button tv-source-pill ${isSelected ? 'is-active' : ''}`}
                    aria-pressed={isSelected}
                    aria-label={item.label}
                    data-tv-focusable="true"
                    data-focus-id={`source-${item.id}`}
                    data-focus-row="2"
                    onClick={() => setServerId(item.id)}
                  >
                    <span className="tv-source-pill-label">{item.label}</span>
                    <span className="tv-source-pill-badge">{item.provider}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Episode Carousel / Grid */}
        {server && server.episodes.length > 0 ? (
          <div className="tv-detail-section tv-episodes-section">
            <h2 className="tv-section-title">
              <span>Danh Sách Tập Phim</span>
              <small className="tv-section-subtitle">{server.label} · {server.episodes.length} tập</small>
            </h2>

            <div className="tv-episode-rail">
              {server.episodes.map((episode, index) => (
                <button
                  key={episode.id}
                  type="button"
                  className="tv-episode-card"
                  data-tv-focusable="true"
                  data-focus-id={`detail-${episode.id}`}
                  data-focus-row={3 + Math.floor(index / 8)}
                  onClick={() => onPlay(server, index)}
                >
                  <div className="tv-episode-card-thumb">
                    <img src={activeBackdrop} alt={episode.title} />
                    <div className="tv-ep-play-overlay">
                      <Play weight="fill" />
                    </div>
                    <span className="tv-ep-num-badge">Tập {index + 1}</span>
                  </div>
                  <div className="tv-episode-card-meta">
                    <span className="tv-ep-title">{episode.title}</span>
                    <span className="tv-ep-quality">FHD 1080p</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="tv-detail-empty-server">
            <p>Nguồn phát này hiện chưa cập nhật tập. Vui lòng chọn nguồn khác ở trên.</p>
          </div>
        )}
      </div>
    </div>
  );
}
