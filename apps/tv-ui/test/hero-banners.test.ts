import type { TvDetail, TvHomePayload } from '@netphim/tv-contracts';
import { describe, expect, it, vi } from 'vitest';
import { decorateHero, resolveHeroBanners } from '../src/data/hero-banners';

const movie = (slug: string, extra: Record<string, unknown> = {}) => ({
  id: slug, slug, title: slug.toUpperCase(), poster: { src: `https://img/${slug}.jpg`, alt: slug }, description: 'd', genres: [], ...extra,
});

const feed: TvHomePayload = {
  hero: movie('a') as never,
  sections: [{ id: 's', title: 'S', variant: 'standard', items: [movie('b') as never] }],
  generatedAt: '2026-12-25T00:00:00Z',
} as TvHomePayload;

describe('hero banners', () => {
  it('uses the admin logo, backdrop and title; https only', () => {
    const config = { slugs: ['a'], customizations: { a: { titleLogo: 'https://image.tmdb.org/logo.png', heroBackdrop: 'javascript:x', customTitle: 'Tên mới' } } };
    const hero = decorateHero(movie('a') as never, config);
    expect(hero.title).toBe('Tên mới');
    expect(hero.titleLogo).toEqual({ src: 'https://image.tmdb.org/logo.png', alt: 'Tên mới' });
    expect(hero.backdrop).toBeUndefined();
  });

  it('keeps the admin order and drops films with nothing to play', async () => {
    const getDetail = vi.fn(async (slug: string) => {
      if (slug === 'c') return { ...movie('c'), servers: [{ id: 'k', episodes: [] }] } as unknown as TvDetail;
      if (slug === 'b') return { ...movie('b'), servers: [{ id: 'k', episodes: [] }] } as unknown as TvDetail;
      return { ...movie(slug), servers: [] } as unknown as TvDetail;
    });
    const heroes = await resolveHeroBanners(feed, { slugs: ['c', 'a', 'empty', 'b'], customizations: {} }, getDetail);
    expect(heroes.map((h) => h.slug)).toEqual(['c', 'a', 'b']);
    expect(getDetail).not.toHaveBeenCalledWith('a');
  });
});
