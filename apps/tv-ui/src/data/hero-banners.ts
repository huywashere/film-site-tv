import type { HeroFeature, TvDetail, TvHomePayload } from '@netphim/tv-contracts';

/** The admin's Hero Banners, as the website's public configuration gives them. */
export type HeroBannerConfig = {
  slugs: string[];
  customizations: Record<string, { heroBackdrop?: string; titleLogo?: string; customTitle?: string }>;
};

const MAX_HEROES = 8;

/** Banners for the hero: the admin's list, else the opening film plus the first Top 10 titles. */
export function pickHeroes(hero: HeroFeature, heroes: HeroFeature[] | undefined, top10: HeroFeature[] = []): HeroFeature[] {
  const list = heroes && heroes.length ? heroes : [hero, ...top10.slice(0, 5)];
  const seen = new Set<string>();
  return list.filter((item) => item?.slug && !seen.has(item.slug) && seen.add(item.slug)).slice(0, MAX_HEROES);
}

const httpsUrl = (value: unknown) =>
  typeof value === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(value.trim()) ? value.trim() : undefined;

export async function fetchHeroBanners(baseUrl: string, signal?: AbortSignal): Promise<HeroBannerConfig> {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/v1/config/public`, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error(`config ${response.status}`);
  const body = await response.json();
  const config = body?.data ?? body;
  const slugs = Array.isArray(config?.heroMovieSlugs)
    ? config.heroMovieSlugs.filter((slug: unknown): slug is string => typeof slug === 'string' && slug.length > 0)
    : [];
  return { slugs: slugs.slice(0, MAX_HEROES), customizations: config?.heroCustomizations ?? {} };
}

/** The admin's artwork and title for one banner film. */
export function decorateHero(movie: HeroFeature, config: HeroBannerConfig): HeroFeature {
  const custom = config.customizations[movie.slug];
  if (!custom) return movie;
  const title = custom.customTitle?.trim() || movie.title;
  const backdrop = httpsUrl(custom.heroBackdrop);
  const logo = httpsUrl(custom.titleLogo);
  return {
    ...movie,
    title,
    backdrop: backdrop ? { src: backdrop, alt: movie.title } : movie.backdrop,
    titleLogo: logo ? { src: logo, alt: title } : movie.titleLogo,
  };
}

const fromDetail = (detail: TvDetail): HeroFeature | null =>
  detail?.slug && detail.servers?.length
    ? {
        id: detail.id,
        slug: detail.slug,
        title: detail.title,
        originalTitle: detail.originalTitle,
        poster: detail.poster,
        backdrop: detail.backdrop,
        year: detail.year,
        quality: detail.quality,
        description: detail.description ?? '',
        genres: detail.genres ?? [],
      }
    : null;

/**
 * Banner films in the admin's order: from the home feed when listed there,
 * else from their detail. A film that has nothing to play is left out.
 */
export async function resolveHeroBanners(
  feed: TvHomePayload,
  config: HeroBannerConfig,
  getDetail: (slug: string) => Promise<TvDetail>,
): Promise<HeroFeature[]> {
  const known = new Map<string, HeroFeature>();
  for (const movie of [...(feed.heroes ?? []), feed.hero]) if (movie?.slug) known.set(movie.slug, movie);
  for (const section of feed.sections) {
    for (const item of section.items) {
      if (!known.has(item.slug)) known.set(item.slug, { ...item, description: '', genres: [] } as HeroFeature);
    }
  }
  const resolved = await Promise.all(
    config.slugs.map(async (slug) => {
      const fromFeed = known.get(slug);
      if (fromFeed?.description) return fromFeed;
      const detail = await getDetail(slug).catch(() => null);
      return (detail && fromDetail(detail)) || fromFeed || null;
    }),
  );
  return resolved.filter((movie): movie is HeroFeature => Boolean(movie)).map((movie) => decorateHero(movie, config));
}
