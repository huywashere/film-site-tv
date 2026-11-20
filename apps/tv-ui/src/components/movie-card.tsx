import type { MovieSummary } from "@netphim/tv-contracts";
import { ImageBroken, Play } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { optimizeImageUrl } from "../data/image-optimizer";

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
  const [useFallbackDirect, setUseFallbackDirect] = useState(false);
  const isContinue = variant === "continue" || variant === "landscape";
  const isTop10 = variant === "top10" && rank !== undefined;
  const rawImageSrc = isContinue && movie.backdrop?.src ? movie.backdrop.src : movie.poster.src;
  const imageAlt = isContinue && movie.backdrop?.alt ? movie.backdrop.alt : movie.poster.alt;

  const optimizedSrc = useMemo(() => {
    return optimizeImageUrl(rawImageSrc, {
      width: isContinue ? 480 : 360,
      quality: 80,
      format: 'webp',
    });
  }, [rawImageSrc, isContinue]);

  const activeSrc = useFallbackDirect ? rawImageSrc : optimizedSrc;

  const handleImageError = () => {
    if (!useFallbackDirect && optimizedSrc !== rawImageSrc) {
      setUseFallbackDirect(true);
    } else {
      setImageFailed(true);
    }
  };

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
      data-rank={rank}
      onClick={() => onSelect(movie)}
      aria-label={`Mở ${movie.title}`}
    >
      {isTop10 && (
        <div className="movie-card__rank" aria-hidden="true">
          <span className="movie-card__rank-number" data-rank={rank}>
            {rank}
          </span>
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
              src={activeSrc}
              alt={imageAlt}
              decoding="async"
              onError={handleImageError}
            />
          )}

          {/* Top-left: IMDb/TMDB Rating Badge OR Vietsub Badge (Matching Web FilmCard) */}
          {!isContinue && (
            <span className="movie-card__badge-top-left">
              {movie.rating ? (
                <span className="movie-card__badge-imdb">
                  IMDb {movie.rating.toFixed(1)}
                </span>
              ) : (
                <span className="movie-card__badge-sub">Vietsub</span>
              )}
            </span>
          )}

          {/* Top-right: Quality Badge (FHD / HD) */}
          {movie.quality && !isContinue && (
            <span className="movie-card__quality">{movie.quality}</span>
          )}

          {/* Bottom-left: Subtitle Badge if rating is at top-left */}
          {!isContinue && Boolean(movie.rating) && (
            <span className="movie-card__badge-bottom-left">
              <span className="movie-card__badge-sub">Vietsub</span>
            </span>
          )}

          {/* Center Play Button Overlay on Focus/Hover */}
          <span className="movie-card__play-badge" aria-hidden="true">
            <span className="movie-card__play-icon">
              <Play weight="fill" />
            </span>
          </span>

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
          <span className="movie-card__title" title={movie.title}>
            {movie.title}
          </span>
          <span className="movie-card__meta">
            {movie.year && <span className="movie-card__year">{movie.year}</span>}
            {movie.year && (movie.originalTitle || movie.matchScore) && (
              <span className="movie-card__dot">•</span>
            )}
            {movie.originalTitle ? (
              <span className="movie-card__origin">{movie.originalTitle}</span>
            ) : movie.matchScore ? (
              <span className="movie-card__match">{movie.matchScore}% Phù hợp</span>
            ) : null}
            {movie.remainingTime && (
              <span className="movie-card__remaining">{movie.remainingTime}</span>
            )}
          </span>
        </span>
      </span>
    </button>
  );
}
