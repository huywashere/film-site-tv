import type { MovieSummary } from "@netphim/tv-contracts";
import { ImageBroken, Play } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { optimizeImageUrl } from "../data/image-optimizer";

type MovieCardProps = {
  movie: MovieSummary;
  focusId: string;
  focusRow: number;
  variant?: "standard" | "top10" | "landscape" | "continue" | "split";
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

  const isSplit = variant === "split";
  const isTop10 = variant === "top10";
  const isLandscape = variant === "landscape" || variant === "continue";
  const isContinue = variant === "continue";

  const effectiveRank = rank !== undefined ? rank : movie.rank;
  const validRank =
    typeof effectiveRank === "number" &&
    Number.isInteger(effectiveRank) &&
    effectiveRank >= 1 &&
    effectiveRank <= 10;

  // Image source resolution:
  // - Landscape & Top 10 prefer 16:9 backdrop
  // - Split & Standard prefer 2:3 poster
  const is16x9Backdrop = isLandscape || isTop10;
  const rawImageSrc = is16x9Backdrop
    ? movie.backdrop?.src || movie.poster?.src || ""
    : movie.poster?.src || movie.backdrop?.src || "";

  const imageAlt = is16x9Backdrop
    ? movie.backdrop?.alt || movie.poster?.alt || movie.title
    : movie.poster?.alt || movie.title;

  const optimizedSrc = useMemo(() => {
    return optimizeImageUrl(rawImageSrc, {
      width: is16x9Backdrop ? 480 : 360,
      quality: 80,
      format: "webp",
    });
  }, [rawImageSrc, is16x9Backdrop]);

  const activeSrc = useFallbackDirect ? rawImageSrc : optimizedSrc;
  // No artwork at all: show the title on a plain tile instead of an empty box.
  const showFallback = imageFailed || !rawImageSrc;

  const handleImageError = () => {
    if (!useFallbackDirect && optimizedSrc !== rawImageSrc) {
      setUseFallbackDirect(true);
    } else {
      setImageFailed(true);
    }
  };

  const cardClasses = [
    "movie-card",
    isSplit ? "movie-card--split" : "",
    isTop10 ? "movie-card--top10" : "",
    isLandscape ? "movie-card--landscape" : "",
    isContinue ? "movie-card--continue" : "",
  ]
    .filter(Boolean)
    .join(" ");

  // --------------------------------------------------------------------------
  // Variant 2: 16:9 Split Lockup Card (.movie-card--split)
  // --------------------------------------------------------------------------
  if (isSplit) {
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
        <span className="movie-card__split-poster">
          {showFallback ? (
            <span className="movie-card__fallback" aria-hidden="true">
              <ImageBroken /><span className="movie-card__fallback-title">{movie.title}</span>
            </span>
          ) : (
            <img
              src={activeSrc}
              alt={imageAlt}
              decoding="async"
              onError={handleImageError}
            />
          )}
          <span className="movie-card__play-badge" aria-hidden="true">
            <span className="movie-card__play-icon">
              <Play weight="fill" />
            </span>
          </span>
        </span>

        <span className="movie-card__split-info">
          {movie.badges?.[0] ? (
            <span className="movie-card__split-tag">{movie.badges[0]}</span>
          ) : null}
          <span className="movie-card__split-title" title={movie.title}>
            {movie.title}
          </span>
          <span className="movie-card__split-genres">
            {movie.genres && movie.genres.length > 0
              ? movie.genres.slice(0, 3).join(" · ")
              : movie.originalTitle || ""}
          </span>
          <span className="movie-card__split-meta">
            {movie.rating ? (
              <span className="movie-card__badge-imdb">
                IMDb {movie.rating.toFixed(1)}
              </span>
            ) : movie.matchScore ? (
              <span className="movie-card__match">{movie.matchScore}% Phù hợp</span>
            ) : (
              <span className="movie-card__badge-sub">Vietsub</span>
            )}
            {movie.year && (
              <span className="movie-card__split-year">{movie.year}</span>
            )}
            {(movie.durationLabel || movie.remainingTime) && (
              <span className="movie-card__split-duration">
                {movie.durationLabel || movie.remainingTime}
              </span>
            )}
          </span>
        </span>
      </button>
    );
  }

  // --------------------------------------------------------------------------
  // Variant 3: Top 10 Ranked Card (.movie-card--top10)
  // --------------------------------------------------------------------------
  if (isTop10) {
    return (
      <button
        type="button"
        className={cardClasses}
        data-tv-focusable="true"
        data-focus-id={focusId}
        data-focus-row={focusRow}
        data-rank={effectiveRank}
        onClick={() => onSelect(movie)}
        aria-label={validRank ? `Top ${effectiveRank}: ${movie.title}` : `Mở ${movie.title}`}
      >
        <span className="movie-card__artwork-wrapper">
          <span className="movie-card__artwork">
            {showFallback ? (
              <span className="movie-card__fallback" aria-hidden="true">
                <ImageBroken /><span className="movie-card__fallback-title">{movie.title}</span>
              </span>
            ) : (
              <img
                src={activeSrc}
                alt={imageAlt}
                decoding="async"
                onError={handleImageError}
              />
            )}

            <span className="movie-card__vignette movie-card__vignette--top10" aria-hidden="true" />

            <span className="movie-card__top10-overlay">
              {validRank && (
                <span className="movie-card__top10-numeral" data-rank={effectiveRank} aria-hidden="true">
                  {effectiveRank}
                </span>
              )}
              <span className="movie-card__top10-content">
                <span className="movie-card__top10-title" title={movie.title}>
                  {movie.title}
                </span>
                <span className="movie-card__top10-meta">
                  {movie.genres && movie.genres.length > 0
                    ? movie.genres.slice(0, 2).join(" · ")
                    : movie.originalTitle}
                  {movie.year && (
                    <span>
                      {(movie.genres?.length || movie.originalTitle) ? " · " : ""}
                      {movie.year}
                    </span>
                  )}
                </span>
              </span>
            </span>

            <span className="movie-card__play-badge" aria-hidden="true">
              <span className="movie-card__play-icon">
                <Play weight="fill" />
              </span>
            </span>
          </span>
        </span>
      </button>
    );
  }

  // --------------------------------------------------------------------------
  // Variant 1: 16:9 Landscape Full-Bleed Card (.movie-card--landscape)
  // --------------------------------------------------------------------------
  if (isLandscape) {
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
        <span className="movie-card__artwork-wrapper">
          <span className="movie-card__artwork">
            {showFallback ? (
              <span className="movie-card__fallback" aria-hidden="true">
                <ImageBroken /><span className="movie-card__fallback-title">{movie.title}</span>
              </span>
            ) : (
              <img
                src={activeSrc}
                alt={imageAlt}
                decoding="async"
                onError={handleImageError}
              />
            )}

            <span className="movie-card__vignette" aria-hidden="true" />

            <span className="movie-card__landscape-overlay">
              <span className="movie-card__landscape-content">
                <span className="movie-card__landscape-title" title={movie.title}>
                  {movie.title}
                </span>
                <span className="movie-card__landscape-meta">
                  {movie.genres && movie.genres.length > 0
                    ? movie.genres.slice(0, 2).join(" · ")
                    : movie.originalTitle}
                  {movie.year && (
                    <span>
                      {(movie.genres?.length || movie.originalTitle) ? " · " : ""}
                      {movie.year}
                    </span>
                  )}
                </span>
              </span>
              {movie.quality && (
                <span className="movie-card__landscape-badge">
                  {movie.quality}
                </span>
              )}
            </span>

            <span className="movie-card__play-badge" aria-hidden="true">
              <span className="movie-card__play-icon">
                <Play weight="fill" />
              </span>
            </span>

            {movie.progressPercent !== undefined && (
              <span className="movie-card__progress" aria-hidden="true">
                <span
                  className="movie-card__progress-fill"
                  style={{ width: `${movie.progressPercent}%` }}
                />
              </span>
            )}
          </span>
        </span>
      </button>
    );
  }

  // --------------------------------------------------------------------------
  // Variant 4: 2:3 Standard Portrait Card (Catalog & Related Movies)
  // --------------------------------------------------------------------------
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
      <span className="movie-card__artwork-wrapper">
        <span className="movie-card__artwork">
          {showFallback ? (
            <span className="movie-card__fallback" aria-hidden="true">
              <ImageBroken /><span className="movie-card__fallback-title">{movie.title}</span>
            </span>
          ) : (
            <img
              src={activeSrc}
              alt={imageAlt}
              decoding="async"
              onError={handleImageError}
            />
          )}

          {/* Top-left: IMDb/TMDB Rating Badge OR Vietsub Badge */}
          <span className="movie-card__badge-top-left">
            {movie.rating ? (
              <span className="movie-card__badge-imdb">
                IMDb {movie.rating.toFixed(1)}
              </span>
            ) : (
              <span className="movie-card__badge-sub">Vietsub</span>
            )}
          </span>

          {/* Top-right: Quality Badge (FHD / HD) */}
          {movie.quality && (
            <span className="movie-card__quality">{movie.quality}</span>
          )}

          {/* Bottom-left: Subtitle Badge if rating is at top-left */}
          {Boolean(movie.rating) && (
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
