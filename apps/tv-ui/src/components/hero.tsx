import type { HeroFeature } from "@netphim/tv-contracts";
import { Info, Play, Sparkle } from "@phosphor-icons/react";
import { useState } from "react";
import { optimizeImageUrl } from "../data/image-optimizer";

type HeroProps = {
  hero: HeroFeature;
  onAction: (label: string) => void;
  onPlay?: () => void;
};

export function Hero({ hero, onAction, onPlay }: HeroProps) {
  const [useFallback, setUseFallback] = useState(false);
  const matchScore = hero.matchScore ?? 98;
  const rank = hero.rank;
  const rawImageSrc = hero.backdrop?.src ?? hero.poster.src;
  const optimizedSrc = optimizeImageUrl(rawImageSrc, { width: 1280, quality: 85, format: 'webp' });
  const activeImageSrc = useFallback ? rawImageSrc : optimizedSrc;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <img
        className="hero__image"
        src={activeImageSrc}
        alt={hero.backdrop?.alt ?? hero.poster.alt}
        fetchPriority="high"
        onError={() => setUseFallback(true)}
      />
      <div className="hero__veil" />
      <div className="hero__ambient-glow" />

      <div className="hero__content">
        {/* Netflix / Apple TV Trending Ribbon */}
        <div className="hero__ribbon">
          <div className="hero__ribbon-badge">
            <Sparkle weight="fill" size={12} />
            <span>{rank ? `TOP ${rank} HÔM NAY` : "FLEXPHIM SPOTLIGHT"}</span>
          </div>
          <span className="hero__ribbon-text">Trải nghiệm điện ảnh đỉnh cao</span>
        </div>

        <h1 id="hero-title" className="hero__title">
          {hero.title}
        </h1>

        {hero.originalTitle && <p className="hero__original">{hero.originalTitle}</p>}

        {/* Cinematic Specs & Match Score */}
        <div className="hero__metadata" aria-label="Thông số phim">
          {hero.rating ? (
            <span className="hero__badge hero__badge--imdb">
              IMDb {hero.rating.toFixed(1)}
            </span>
          ) : null}
          <span className="hero__match-score">{matchScore}% Phù hợp</span>
          {hero.year && <span className="hero__year">{hero.year}</span>}
          <span className="hero__badge hero__badge--tech">{hero.quality || "FHD 1080P"}</span>
          <span className="hero__badge hero__badge--tech">DOLBY VISION</span>
          <span className="hero__badge hero__badge--tech">5.1 ATMOS</span>
          <span className="hero__badge hero__badge--age">T16</span>
          {hero.durationLabel && <span className="hero__duration">{hero.durationLabel}</span>}
        </div>

        {hero.genres.length > 0 && (
          <div className="hero__genres">
            {hero.genres.slice(0, 4).map((genre) => (
              <span key={genre} className="hero__genre-tag">
                {genre}
              </span>
            ))}
          </div>
        )}

        <p className="hero__description">{hero.description}</p>

        <div className="hero__actions">
          <button
            type="button"
            className="primary-button hero__btn-play"
            data-tv-focusable="true"
            data-focus-id="hero-play"
            data-focus-row="1"
            onClick={() => {
              if (onPlay) {
                onPlay();
              } else {
                onAction(`Xem ${hero.title}`);
              }
            }}
          >
            <Play weight="fill" aria-hidden="true" />
            <span>Xem ngay</span>
          </button>
          <button
            type="button"
            className="secondary-button hero__btn-detail"
            data-tv-focusable="true"
            data-focus-id="hero-detail"
            data-focus-row="1"
            aria-label="Chi tiết"
            onClick={() => onAction(`Chi tiết ${hero.title}`)}
          >
            <Info weight="bold" aria-hidden="true" />
            <span>Chi tiết</span>
          </button>
        </div>
      </div>
    </section>
  );
}
