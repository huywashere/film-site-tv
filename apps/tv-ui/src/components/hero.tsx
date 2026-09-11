import type { HeroFeature } from "@netphim/tv-contracts";
import { Info, Play } from "@phosphor-icons/react";

type HeroProps = {
  hero: HeroFeature;
  onAction: (label: string) => void;
  onPlay?: () => void;
};

export function Hero({ hero, onAction, onPlay }: HeroProps) {
  const matchScore = hero.matchScore ?? 98;
  const rank = hero.rank ?? 1;

  return (
    <section className="hero" aria-labelledby="hero-title">
      <img
        className="hero__image"
        src={hero.backdrop?.src ?? hero.poster.src}
        alt={hero.backdrop?.alt ?? hero.poster.alt}
        fetchPriority="high"
      />
      <div className="hero__veil" />
      <div className="hero__ambient-glow" />

      <div className="hero__content">
        {/* Netflix / Apple TV Trending Ribbon */}
        <div className="hero__ribbon">
          <span className="hero__ribbon-badge">TOP {rank}</span>
          <span className="hero__ribbon-text">Thịnh hành nhất trên NetPhim hôm nay</span>
        </div>

        <h1 id="hero-title" className="hero__title">
          {hero.title}
        </h1>

        {hero.originalTitle && <p className="hero__original">{hero.originalTitle}</p>}

        {/* Cinematic Specs & Match Score */}
        <div className="hero__metadata" aria-label="Thông số phim">
          <span className="hero__match-score">{matchScore}% Phù hợp</span>
          {hero.year && <span className="hero__year">{hero.year}</span>}
          <span className="hero__badge hero__badge--age">T16</span>
          {hero.durationLabel && <span className="hero__duration">{hero.durationLabel}</span>}
          <span className="hero__badge hero__badge--tech">{hero.quality || "4K UHD"}</span>
          <span className="hero__badge hero__badge--tech">Dolby Vision</span>
          <span className="hero__badge hero__badge--tech">Dolby Atmos</span>
        </div>

        {hero.genres.length > 0 && (
          <div className="hero__genres">
            {hero.genres.slice(0, 3).map((genre) => (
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
