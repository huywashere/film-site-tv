import type { HeroFeature } from "@netphim/tv-contracts";
import { Info, Play } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { optimizeImageUrl } from "../data/image-optimizer";

type HeroProps = {
  /** Banners to rotate through; the first one shows first. */
  heroes: HeroFeature[];
  onOpen: (movie: HeroFeature) => void;
  onPlay: (movie: HeroFeature) => void;
};

const ROTATE_MS = 8_000;
// After the viewer presses a key or clicks, hold the current film so it does not change
// under the remote while they decide.
const HOLD_AFTER_KEY_MS = 15_000;

// Full HD: the hero fills a 1920px TV screen, so a 1280px image looked soft.
const heroImage = (movie: HeroFeature) =>
  optimizeImageUrl(movie.backdrop?.src ?? movie.poster.src, { width: 1920, quality: 88, format: "webp" });

export function Hero({ heroes, onOpen, onPlay }: HeroProps) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const lastKeyAt = useRef(0);
  const count = heroes.length;
  const hero = heroes[Math.min(index, count - 1)] ?? heroes[0];

  useEffect(() => {
    const onKey = () => { lastKeyAt.current = Date.now(); };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onKey, true);
    };
  }, []);

  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastKeyAt.current < HOLD_AFTER_KEY_MS) return;
      setIndex((current) => (current + 1) % count);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [count]);

  // Warm the next backdrop so the switch shows a finished picture.
  useEffect(() => {
    if (count < 2) return;
    const next = heroes[(index + 1) % count];
    if (!next) return;
    const image = new Image();
    image.src = heroImage(next);
  }, [index, count, heroes]);

  if (!hero) return null;
  const rawSrc = hero.backdrop?.src ?? hero.poster.src;
  const imageSrc = failed[hero.slug] ? rawSrc : heroImage(hero);

  return (
    <section className="hero" aria-labelledby="hero-title" aria-roledescription="carousel">
      <img
        key={hero.slug}
        className="hero__image hero__image--enter"
        src={imageSrc}
        alt={hero.backdrop?.alt ?? hero.poster.alt}
        fetchPriority="high"
        onError={() => setFailed((current) => ({ ...current, [hero.slug]: true }))}
      />
      <div className="hero__veil" />
      <div className="hero__ambient-glow" />

      <div className="hero__content" key={`content-${hero.slug}`}>
        {hero.titleLogo && !failed[`logo:${hero.slug}`] ? (
          <h1 id="hero-title" className="hero__title hero__title--logo">
            <img
              className="hero__logo"
              src={optimizeImageUrl(hero.titleLogo.src, { width: 900, quality: 90, format: "webp" })}
              alt={hero.title}
              onError={() => setFailed((current) => ({ ...current, [`logo:${hero.slug}`]: true }))}
            />
          </h1>
        ) : (
          <h1 id="hero-title" className="hero__title">
            {hero.title}
          </h1>
        )}

        {hero.originalTitle && <p className="hero__original">{hero.originalTitle}</p>}

        {/* Only real metadata, shown as small flat chips like the web hero. */}
        <div className="hero__metadata hero__meta-pills" aria-label="Thông số phim">
          {hero.quality ? <span className="hero__meta-pill">{hero.quality}</span> : null}
          {hero.year ? <span className="hero__meta-pill">{hero.year}</span> : null}
          {hero.rating ? (
            <span className="hero__meta-pill hero__meta-pill--rating">★ {hero.rating.toFixed(1)}</span>
          ) : null}
          {hero.durationLabel ? <span className="hero__meta-pill">{hero.durationLabel}</span> : null}
          {hero.contentRating ? <span className="hero__meta-pill">{hero.contentRating}</span> : null}
          {hero.genres && hero.genres.length > 0 && hero.genres.slice(0, 4).map((genre) => (
            <span key={genre} className="hero__meta-pill hero__meta-pill--genre">
              {genre}
            </span>
          ))}
        </div>

        {hero.description ? <p className="hero__description">{hero.description}</p> : null}

        <div className="hero__actions">
          <button
            type="button"
            className="primary-button hero__btn-play"
            data-tv-focusable="true"
            data-focus-id="hero-play"
            data-focus-row="1"
            onClick={() => onPlay(hero)}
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
            onClick={() => onOpen(hero)}
          >
            <Info weight="bold" aria-hidden="true" />
            <span>Chi tiết</span>
          </button>
        </div>
      </div>

      {count > 1 ? (
        <div className="hero__dots" aria-hidden="true">
          {heroes.map((item, dot) => (
            <span key={item.slug} className={dot === index ? "hero__dot hero__dot--active" : "hero__dot"} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
