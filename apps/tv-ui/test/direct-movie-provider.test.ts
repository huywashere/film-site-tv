if (typeof window === 'undefined') {
  (globalThis as unknown as { window: unknown }).window = {
    location: { origin: 'http://localhost:4173' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  };
}

import { beforeAll, describe, expect, it } from 'vitest';
import type { TmdbPersonCredit } from '../src/data/tmdb-service';

let sanitizePersonList: typeof import('../src/data/direct-movie-provider').sanitizePersonList;
let toGenreSlug: typeof import('../src/data/direct-movie-provider').toGenreSlug;
let buildPersonCredits: typeof import('../src/data/direct-movie-provider').buildPersonCredits;
let getRelatedMovies: typeof import('../src/data/direct-movie-provider').getRelatedMovies;
let fetchTmdbCredits: typeof import('../src/data/tmdb-service').fetchTmdbCredits;

beforeAll(async () => {
  const mod = await import('../src/data/direct-movie-provider');
  const tmdbMod = await import('../src/data/tmdb-service');
  sanitizePersonList = mod.sanitizePersonList;
  toGenreSlug = mod.toGenreSlug;
  buildPersonCredits = mod.buildPersonCredits;
  getRelatedMovies = mod.getRelatedMovies;
  fetchTmdbCredits = tmdbMod.fetchTmdbCredits;
});

describe('DirectMovieProvider & Cast Processing', () => {
  describe('sanitizePersonList', () => {
    it('sanitizes comma/semicolon/newline separated strings and filters invalid values', () => {
      const rawString = 'Christopher Nolan, Cillian Murphy; Đang cập nhật\nN/A, Emily Blunt, None,  ';
      const result = sanitizePersonList(rawString);
      expect(result).toEqual(['Christopher Nolan', 'Cillian Murphy', 'Emily Blunt']);
    });

    it('sanitizes arrays of strings or objects', () => {
      const rawArray = [
        'Leonardo DiCaprio',
        'Đang cập nhật',
        { name: 'Joseph Gordon-Levitt' },
        'n/a',
        'Elliot Page',
      ];
      const result = sanitizePersonList(rawArray);
      expect(result).toEqual(['Leonardo DiCaprio', 'Joseph Gordon-Levitt', 'Elliot Page']);
    });

    it('handles empty or undefined input gracefully', () => {
      expect(sanitizePersonList(null)).toEqual([]);
      expect(sanitizePersonList(undefined)).toEqual([]);
      expect(sanitizePersonList('')).toEqual([]);
    });
  });

  describe('toGenreSlug', () => {
    it('maps known Vietnamese genre names to KKPhim category slugs', () => {
      expect(toGenreSlug('Hành động')).toBe('hanh-dong');
      expect(toGenreSlug('Tình Cảm')).toBe('tinh-cam');
      expect(toGenreSlug('Tâm Lý')).toBe('tam-ly');
      expect(toGenreSlug('Hoạt Hình')).toBe('hoat-hinh');
      expect(toGenreSlug('Khoa Học Viễn Tưởng')).toBe('vien-tuong');
    });

    it('slugifies diacritic strings fallback gracefully', () => {
      expect(toGenreSlug('Phim Phiêu Lưu Mạo Hiểm')).toBe('phim-phieu-luu-mao-hiem');
    });

    it('returns default slug for empty string', () => {
      expect(toGenreSlug('')).toBe('hanh-dong');
    });
  });

  describe('buildPersonCredits', () => {
    it('creates PersonCredit array with directors first, then actors', () => {
      const directors = ['Christopher Nolan'];
      const actors = ['Cillian Murphy', 'Robert Downey Jr.'];

      const credits = buildPersonCredits(directors, actors);

      expect(credits).toHaveLength(3);
      expect(credits[0]).toEqual({
        name: 'Christopher Nolan',
        role: 'director',
        character: 'Đạo diễn',
        avatarUrl: undefined,
      });
      expect(credits[1]).toEqual({
        name: 'Cillian Murphy',
        role: 'actor',
        character: undefined,
        avatarUrl: undefined,
      });
      expect(credits[2]).toEqual({
        name: 'Robert Downey Jr.',
        role: 'actor',
        character: undefined,
        avatarUrl: undefined,
      });
    });

    it('matches and enriches TMDB avatar URLs and character names', () => {
      const directors = ['Christopher Nolan'];
      const actors = ['Cillian Murphy'];
      const tmdbCredits: TmdbPersonCredit[] = [
        {
          id: 525,
          name: 'Christopher Nolan',
          role: 'director',
          character: 'Director',
          avatarUrl: 'https://image.tmdb.org/t/p/w185/nolan.jpg',
        },
        {
          id: 2037,
          name: 'Cillian Murphy',
          role: 'actor',
          character: 'J. Robert Oppenheimer',
          avatarUrl: 'https://image.tmdb.org/t/p/w185/murphy.jpg',
        },
      ];

      const credits = buildPersonCredits(directors, actors, tmdbCredits);

      expect(credits[0].avatarUrl).toBe('https://image.tmdb.org/t/p/w185/nolan.jpg');
      expect(credits[1].character).toBe('J. Robert Oppenheimer');
      expect(credits[1].avatarUrl).toBe('https://image.tmdb.org/t/p/w185/murphy.jpg');
    });

    it('augments credits with TMDB list if raw source has few cast members', () => {
      const directors: string[] = [];
      const actors: string[] = ['Actor 1'];
      const tmdbCredits: TmdbPersonCredit[] = [
        { name: 'Actor 1', role: 'actor' },
        { name: 'Actor 2', role: 'actor', avatarUrl: 'https://image.tmdb.org/t/p/w185/a2.jpg' },
      ];

      const credits = buildPersonCredits(directors, actors, tmdbCredits);
      expect(credits).toHaveLength(2);
      expect(credits.some((c) => c.name === 'Actor 2')).toBe(true);
    });
  });

  describe('getRelatedMovies', () => {
    it('queries genre endpoint, filters out excludeSlug, and normalizes MovieSummary', async () => {
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = (async (url: string | URL | Request) => {
          const urlStr = String(url);
          if (urlStr.includes('/api/the-loai/hanh-dong')) {
            return {
              ok: true,
              json: async () => ({
                status: true,
                data: {
                  APP_DOMAIN_CDN_IMAGE: 'https://phimimg.com',
                  items: [
                    { _id: '1', name: 'Phim Hanh Dong 1', slug: 'phim-current', thumb_url: '/t1.jpg' },
                    { _id: '2', name: 'Phim Hanh Dong 2', slug: 'phim-related-1', thumb_url: '/t2.jpg' },
                    { _id: '3', name: 'Phim Hanh Dong 3', slug: 'phim-related-2', thumb_url: '/t3.jpg' },
                  ],
                },
              }),
            } as unknown as Response;
          }
          throw new Error('Not found');
        }) as typeof globalThis.fetch;

        const results = await getRelatedMovies('Hành động', 'phim-current');
        expect(results).toHaveLength(2);
        expect(results.some((m) => m.slug === 'phim-current')).toBe(false);
        expect(results[0].slug).toBe('phim-related-1');
        expect(results[0].title).toBe('Phim Hanh Dong 2');
        expect(results[0].poster.src).toBe('https://phimimg.com/t2.jpg');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('fetchTmdbCredits', () => {
    it('resolves credits and builds profile URLs from TMDB API', async () => {
      const originalFetch = globalThis.fetch;
      try {
        globalThis.fetch = (async (url: string | URL | Request) => {
          const urlStr = String(url);
          if (urlStr.includes('/movie/999/credits')) {
            return {
              ok: true,
              json: async () => ({
                crew: [{ id: 1, name: 'Director One', job: 'Director', profile_path: '/dir1.jpg' }],
                cast: [{ id: 2, name: 'Lead Actor', character: 'Hero', profile_path: '/actor1.jpg' }],
              }),
            } as unknown as Response;
          }
          throw new Error('Not found');
        }) as typeof globalThis.fetch;

        const credits = await fetchTmdbCredits({
          title: 'Test Movie',
          tmdbId: 999,
          tmdbType: 'movie',
        });

        expect(credits).toHaveLength(2);
        expect(credits[0]).toEqual({
          id: 1,
          name: 'Director One',
          role: 'director',
          character: 'Đạo diễn',
          avatarUrl: 'https://image.tmdb.org/t/p/w185/dir1.jpg',
        });
        expect(credits[1]).toEqual({
          id: 2,
          name: 'Lead Actor',
          role: 'actor',
          character: 'Hero',
          avatarUrl: 'https://image.tmdb.org/t/p/w185/actor1.jpg',
        });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
