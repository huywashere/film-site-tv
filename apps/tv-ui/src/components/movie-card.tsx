import type { MovieSummary } from "@netphim/tv-contracts";
import { ImageBroken } from "@phosphor-icons/react";
import { useState } from "react";

type MovieCardProps = {
  movie: MovieSummary;
  focusId: string;
  focusRow: number;
  variant?: "standard" | "top10" | "landscape" | "continue";
  rank?: number;
  onSelect: (movie: MovieSummary) => void;
};

export function MovieCard({
  movie,
  focusId,
  focusRow,
  variant = "standard",
  rank,
  onSelect,
}: MovieCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const isContinue = variant === "continue" || variant === "landscape";
  const isTop10 = variant === "top10" && rank !== undefined;
  const imageSrc = isContinue && movie.backdrop?.src ? movie.backdrop.src : movie.poster.src;
  const imageAlt = isContinue && movie.backdrop?.alt ? movie.backdrop.alt : movie.poster.alt;

  const cardClasses = [
    "movie-card",
    isTop10 ? "movie-card--top10" : "",
    isContinue ? "movie-card--landscape" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={cardClasses}
      data-tv-focusable="true"
      data-focus-id={focusId}
      data-focus-row={focusRow}
      onClick={() => onSelect(movie)}
      aria-label={`Mở ${movie.title}`}
    >
      {isTop10 && (
        <div className="movie-card__rank" aria-hidden="true">
          <span className="movie-card__rank-number">{rank}</span>
        </div>
      )}

      <span className="movie-card__artwork-wrapper">
        <span className="movie-card__artwork">
          {imageFailed ? (
            <span className="movie-card__fallback" aria-hidden="true">
              <ImageBroken />
            </span>
          ) : (
            <img
              src={imageSrc}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
            />
          )}

          {/* Apple TV Specular Sheen & Overlay */}
          <span className="movie-card__sheen" aria-hidden="true" />

          {/* iQIYI / WeTV Exclusive Badge */}
          {!isContinue && (
            <span className="movie-card__badge-exclusive">ĐỘC QUYỀN</span>
          )}

          {/* Media Badges */}
          {movie.quality && !isContinue && (
            <span className="movie-card__quality">{movie.quality}</span>
          )}

          {isContinue && (
            <span className="movie-card__play-badge" aria-hidden="true">
              <span className="movie-card__play-icon" />
            </span>
          )}

          {/* Continue Watching Progress Bar */}
          {movie.progressPercent !== undefined && (
            <span className="movie-card__progress" aria-hidden="true">
              <span
                className="movie-card__progress-fill"
                style={{ width: `${movie.progressPercent}%` }}
              />
            </span>
          )}
        </span>

        <span className="movie-card__info">
          <span className="movie-card__title">{movie.title}</span>
          <span className="movie-card__meta">
            {movie.matchScore && (
              <span className="movie-card__match">{movie.matchScore}% Phù hợp</span>
            )}
            {movie.year && <span className="movie-card__year">{movie.year}</span>}
            {movie.remainingTime && (
              <span className="movie-card__remaining">{movie.remainingTime}</span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
