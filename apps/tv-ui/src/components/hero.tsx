import type { HeroFeature } from "@netphim/tv-contracts";
import { Info, Play, Sparkle } from "@phosphor-icons/react";
import { useState } from "react";
import { optimizeImageUrl } from "../data/image-optimizer";

type HeroProps = {
  hero: HeroFeature;
  onAction: (label: string) => void;
  onPlay?: () => void;
  activeSlide?: number;
};

export function Hero({ hero, onAction, onPlay, activeSlide = 0 }: HeroProps) {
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

        {/* Cno.to Frosted Glass Meta Pills */}
        <div className="hero__metadata hero__meta-pills" aria-label="Thông số phim">
          {hero.rating ? (
            <span className="hero__meta-pill hero__meta-pill--rating">
              ⭐ {hero.rating.toFixed(1)}/10
            </span>
          ) : null}
          <span className="hero__meta-pill hero__meta-pill--match">{matchScore}% Phù hợp</span>
          {hero.year && (
            <span className="hero__meta-pill hero__meta-pill--year">
              📅 {hero.year}
            </span>
          )}
          {hero.durationLabel && (
            <span className="hero__meta-pill hero__meta-pill--duration">
              ⏱ {hero.durationLabel}
            </span>
          )}
          <span className="hero__meta-pill hero__meta-pill--tech">{hero.quality || "FHD 1080P"}</span>
          <span className="hero__meta-pill hero__meta-pill--tech">DOLBY VISION</span>
          <span className="hero__meta-pill hero__meta-pill--tech">5.1 ATMOS</span>
          <span className="hero__meta-pill hero__meta-pill--age">{hero.contentRating || "T16"}</span>
          {hero.genres && hero.genres.length > 0 && hero.genres.slice(0, 4).map((genre) => (
            <span key={genre} className="hero__meta-pill hero__meta-pill--genre">
              {genre}
            </span>
          ))}
        </div>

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

      {/* Cno.to 8-Item Carousel Indicator Dots (Non-focusable, aria-hidden for remote D-pad focus traversal) */}
      <div className="hero__carousel-indicators" aria-hidden="true">
        {Array.from({ length: 8 }).map((_, index) => {
          const isActive = index === (activeSlide % 8);
          return (
            <span
              key={index}
              className={`hero__carousel-dot ${isActive ? "hero__carousel-dot--active" : ""}`}
            />
          );
        })}
      </div>
    </section>
  );
}
