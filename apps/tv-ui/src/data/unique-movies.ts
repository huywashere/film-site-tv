import type { MovieSummary } from '@netphim/tv-contracts';

const titleKey = (value?: string) =>
  (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * Sources list the same film under different slugs ("100 Ngày Lừa Dối" came
 * twice), and spell the original title differently, so match on the
 * Vietnamese title + year. Keep the first, preferring the copy with a poster.
 */
export function uniqueMovies(items: MovieSummary[]): MovieSummary[] {
  const result: MovieSummary[] = [];
  const bySlug = new Set<string>();
  const byTitle = new Map<string, number>();
  for (const movie of items) {
    if (!movie?.slug || bySlug.has(movie.slug)) continue;
    bySlug.add(movie.slug);
    const key = `${titleKey(movie.title)}|${movie.year ?? ''}`;
    const seen = byTitle.get(key);
    if (seen === undefined) {
      byTitle.set(key, result.length);
      result.push(movie);
    } else if (!result[seen]?.poster?.src && movie.poster?.src) {
      result[seen] = movie;
    }
  }
  return result;
}
