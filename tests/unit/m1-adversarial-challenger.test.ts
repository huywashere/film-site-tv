import { describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type {
  HomeSection,
  HomeSectionVariant,
  MovieSummary,
  TvHomePayload,
} from '@netphim/tv-contracts';
import { demoHome } from '../../apps/tv-ui/src/data/demo-home';
import { directMovieProvider } from '../../apps/tv-ui/src/data/direct-movie-provider';

// ============================================================================
// ADVERSARIAL CHALLENGER 1 TEST SUITE: MILESTONE 1 VERIFICATION
// Responsibilities:
// 1. Edge cases in HomeSectionVariant (undefined, null, unknown variant strings, case sensitivity)
// 2. Boundary checks on MovieSummary (missing optional fields, empty genres, out-of-range ranks, zero durations)
// 3. Resilience of getDirectHome() under empty or partially missing upstream arrays
// 4. Verification of mock catalog demoHome and design tokens in tokens.css
// ============================================================================

describe('M1 Challenger: HomeSectionVariant Edge Cases & Discriminator Robustness', () => {
  const validVariants: HomeSectionVariant[] = [
    'standard',
    'top10',
    'landscape',
    'continue',
    'split',
  ];

  it('permits all 5 valid HomeSectionVariant values in contract assignments', () => {
    validVariants.forEach((v) => {
      const section: HomeSection = {
        id: `section-${v}`,
        title: `Test Section for ${v}`,
        variant: v,
        items: [],
      };
      expect(section.variant).toBe(v);
    });
  });

  it('permits section.variant to be undefined (fallback to standard rail)', () => {
    const section: HomeSection = {
      id: 'section-no-variant',
      title: 'Section without variant',
      items: [],
    };
    expect(section.variant).toBeUndefined();

    // Standard fallback resolution test
    const resolvedVariant = section.variant || 'standard';
    expect(resolvedVariant).toBe('standard');
  });

  it('safely handles hostile / unexpected variant strings without crashing or throwing', () => {
    const hostileVariants = [
      null,
      undefined,
      '',
      '   ',
      'UNKNOWN_VARIANT',
      'grid',
      'carousel',
      'SPLIT',
      'Top10',
      '__proto__',
      12345,
    ];

    hostileVariants.forEach((raw) => {
      // Pure runtime fallback behavior: unknown variant must fall back to 'standard'
      const norm = typeof raw === 'string' ? raw.toLowerCase().trim() : '';
      const isKnown = validVariants.includes(norm as HomeSectionVariant);
      const safeVariant: HomeSectionVariant = isKnown ? (norm as HomeSectionVariant) : 'standard';

      if (raw === 'SPLIT') {
        expect(safeVariant).toBe('split');
      } else if (raw === 'Top10') {
        expect(safeVariant).toBe('top10');
      } else {
        expect(['standard', 'split', 'top10']).toContain(safeVariant);
        if (norm !== 'split' && norm !== 'top10') {
          expect(safeVariant).toBe('standard');
        }
      }
    });
  });

  it('handles empty sections array in TvHomePayload gracefully', () => {
    const emptyPayload: TvHomePayload = {
      hero: demoHome.hero,
      sections: [],
      generatedAt: new Date().toISOString(),
    };
    expect(emptyPayload.sections).toHaveLength(0);
    expect(emptyPayload.hero.id).toBeDefined();
  });
});

describe('M1 Challenger: Boundary Checks on MovieSummary', () => {
  it('supports absolute minimal MovieSummary with only required fields', () => {
    const minimalMovie: MovieSummary = {
      id: 'min-1',
      slug: 'min-slug',
      title: 'Minimal Movie',
      poster: {
        src: 'https://phimimg.com/poster.jpg',
        alt: 'Minimal Movie Poster',
      },
    };

    expect(minimalMovie.id).toBe('min-1');
    expect(minimalMovie.title).toBe('Minimal Movie');
    expect(minimalMovie.originalTitle).toBeUndefined();
    expect(minimalMovie.year).toBeUndefined();
    expect(minimalMovie.quality).toBeUndefined();
    expect(minimalMovie.progressPercent).toBeUndefined();
    expect(minimalMovie.remainingTime).toBeUndefined();
    expect(minimalMovie.backdrop).toBeUndefined();
    expect(minimalMovie.rank).toBeUndefined();
    expect(minimalMovie.matchScore).toBeUndefined();
    expect(minimalMovie.rating).toBeUndefined();
    expect(minimalMovie.logo).toBeUndefined();
    expect(minimalMovie.genres).toBeUndefined();
    expect(minimalMovie.durationLabel).toBeUndefined();
    expect(minimalMovie.contentRating).toBeUndefined();
    expect(minimalMovie.badges).toBeUndefined();
    expect(minimalMovie.country).toBeUndefined();
  });

  describe('Genres Boundary & Hostile Arrays', () => {
    it('handles empty genres array without throwing', () => {
      const movie: MovieSummary = {
        id: 'genres-empty',
        slug: 'genres-empty',
        title: 'Empty Genres Movie',
        poster: { src: '', alt: '' },
        genres: [],
      };
      expect(movie.genres).toEqual([]);
      expect(movie.genres?.length).toBe(0);
      expect(movie.genres?.[0] || 'Điện ảnh').toBe('Điện ảnh');
    });

    it('handles genres containing empty strings or whitespace', () => {
      const rawGenres = ['', '   ', 'Hành động', ''];
      const cleaned = rawGenres.map((g) => g.trim()).filter(Boolean);
      expect(cleaned).toEqual(['Hành động']);
    });

    it('handles large genres array (>20 elements) efficiently', () => {
      const largeGenres = Array.from({ length: 25 }, (_, i) => `Genre ${i + 1}`);
      const movie: MovieSummary = {
        id: 'large-genres',
        slug: 'large-genres',
        title: 'Large Genres',
        poster: { src: '', alt: '' },
        genres: largeGenres,
      };
      expect(movie.genres).toHaveLength(25);
      expect(movie.genres?.slice(0, 3)).toEqual(['Genre 1', 'Genre 2', 'Genre 3']);
    });
  });

  describe('Rank Boundary & Top 10 Numerals', () => {
    function isValidTop10Rank(rank?: number): boolean {
      return typeof rank === 'number' && Number.isInteger(rank) && rank >= 1 && rank <= 10;
    }

    it('validates strictly in-range ranks (1 to 10)', () => {
      for (let r = 1; r <= 10; r++) {
        expect(isValidTop10Rank(r)).toBe(true);
      }
    });

    it('rejects out-of-range, negative, zero, float, and non-numeric ranks', () => {
      expect(isValidTop10Rank(undefined)).toBe(false);
      expect(isValidTop10Rank(0)).toBe(false);
      expect(isValidTop10Rank(-1)).toBe(false);
      expect(isValidTop10Rank(11)).toBe(false);
      expect(isValidTop10Rank(999)).toBe(false);
      expect(isValidTop10Rank(1.5)).toBe(false);
      expect(isValidTop10Rank(NaN)).toBe(false);
      expect(isValidTop10Rank(Infinity)).toBe(false);
    });
  });

  describe('Duration & Progress Boundary', () => {
    it('handles zero progressPercent (0%), normal progress, and upper boundary (100%)', () => {
      const movie0: MovieSummary = {
        id: 'p0',
        slug: 'p0',
        title: 'Zero Progress',
        poster: { src: '', alt: '' },
        progressPercent: 0,
        remainingTime: '1 giờ 45 phút',
      };
      const movie100: MovieSummary = {
        id: 'p100',
        slug: 'p100',
        title: 'Finished Progress',
        poster: { src: '', alt: '' },
        progressPercent: 100,
        remainingTime: '0 phút',
      };

      expect(movie0.progressPercent).toBe(0);
      expect(movie100.progressPercent).toBe(100);

      // Safe clamp helper
      const clampProgress = (p?: number) => Math.max(0, Math.min(100, p ?? 0));
      expect(clampProgress(movie0.progressPercent)).toBe(0);
      expect(clampProgress(movie100.progressPercent)).toBe(100);
      expect(clampProgress(-15)).toBe(0);
      expect(clampProgress(120)).toBe(100);
      expect(clampProgress(undefined)).toBe(0);
    });

    it('handles zero or empty durationLabel gracefully', () => {
      const movieZeroDuration: MovieSummary = {
        id: 'd0',
        slug: 'd0',
        title: 'Zero Duration',
        poster: { src: '', alt: '' },
        durationLabel: '0 phút',
      };
      const movieEmptyDuration: MovieSummary = {
        id: 'de',
        slug: 'de',
        title: 'Empty Duration',
        poster: { src: '', alt: '' },
        durationLabel: '',
      };

      expect(movieZeroDuration.durationLabel).toBe('0 phút');
      expect(movieEmptyDuration.durationLabel).toBe('');
    });
  });

  describe('Rating & MatchScore Boundary', () => {
    it('handles boundary values for TMDB rating (0 to 10) and matchScore (0 to 100)', () => {
      const movieMinScore: MovieSummary = {
        id: 's0',
        slug: 's0',
        title: 'Zero Score',
        poster: { src: '', alt: '' },
        rating: 0,
        matchScore: 0,
      };
      const movieMaxScore: MovieSummary = {
        id: 's100',
        slug: 's100',
        title: 'Max Score',
        poster: { src: '', alt: '' },
        rating: 10,
        matchScore: 100,
      };

      expect(movieMinScore.rating).toBe(0);
      expect(movieMinScore.matchScore).toBe(0);
      expect(movieMaxScore.rating).toBe(10);
      expect(movieMaxScore.matchScore).toBe(100);
    });
  });

  describe('Logo, Backdrop & Badges Boundary', () => {
    it('handles presence of logo asset and absence of backdrop asset', () => {
      const movie: MovieSummary = {
        id: 'm-logo',
        slug: 'm-logo',
        title: 'Movie With Logo',
        poster: { src: 'https://phimimg.com/p.jpg', alt: 'Poster' },
        logo: { src: 'https://phimimg.com/logo.png', alt: 'Logo' },
        badges: ['4K UHD', 'Dolby Vision', '5.1'],
      };

      expect(movie.logo?.src).toBe('https://phimimg.com/logo.png');
      expect(movie.backdrop).toBeUndefined();
      expect(movie.badges).toHaveLength(3);

      // Safe image fallback check for landscape cards without backdrop
      const imageForLandscape = movie.backdrop?.src || movie.poster.src;
      expect(imageForLandscape).toBe('https://phimimg.com/p.jpg');
    });
  });
});

describe('M1 Challenger: Resilience of getDirectHome()', () => {
  const createMockMovie = (prefix: string, index: number): MovieSummary => ({
    id: `${prefix}-${index}`,
    slug: `${prefix}-${index}`,
    title: `${prefix} Movie ${index}`,
    poster: { src: `https://phimimg.com/${prefix}-${index}.jpg`, alt: `${prefix} Movie ${index}` },
    backdrop: { src: `https://phimimg.com/${prefix}-${index}-bg.jpg`, alt: `${prefix} Movie ${index}` },
    year: 2026,
    quality: '4K UHD',
    matchScore: 95,
  });

  it('Case 1: Standard full feed (24 items in each catalog category) builds all 5 rails', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      const items = Array.from({ length: 24 }, (_, i) => createMockMovie(kind, i + 1));
      return { items, page: 1, hasMore: true };
    });

    const result: TvHomePayload = await mockProvider.getDirectHome();

    expect(result.hero).toBeDefined();
    expect(result.hero.title).toBe('latest Movie 1');
    expect(result.sections).toHaveLength(5);

    const sectionIds = result.sections.map((s: HomeSection) => s.id);
    expect(sectionIds).toEqual(['top-10', 'series', 'landscape-trending', 'single', 'anime']);

    // Check variant assignments
    const top10 = result.sections.find((s: HomeSection) => s.id === 'top-10');
    expect(top10?.variant).toBe('top10');
    expect(top10?.items).toHaveLength(10);
    expect(top10?.items[0].rank).toBe(1);
    expect(top10?.items[9].rank).toBe(10);

    const series = result.sections.find((s: HomeSection) => s.id === 'series');
    expect(series?.variant).toBe('split');
    expect(series?.items).toHaveLength(12);

    const landscape = result.sections.find((s: HomeSection) => s.id === 'landscape-trending');
    expect(landscape?.variant).toBe('landscape');
    expect(landscape?.items).toHaveLength(12);

    const single = result.sections.find((s: HomeSection) => s.id === 'single');
    expect(single?.variant).toBe('standard');
    expect(single?.items).toHaveLength(16);

    const anime = result.sections.find((s: HomeSection) => s.id === 'anime');
    expect(anime?.variant).toBe('standard');
    expect(anime?.items).toHaveLength(16);
  });

  it('Case 2: latestItems is empty ([]), but series and single have data', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      if (kind === 'latest') return { items: [], page: 1, hasMore: false };
      if (kind === 'series') {
        return { items: Array.from({ length: 8 }, (_, i) => createMockMovie('series', i + 1)), page: 1, hasMore: false };
      }
      if (kind === 'single') {
        return { items: Array.from({ length: 8 }, (_, i) => createMockMovie('single', i + 1)), page: 1, hasMore: false };
      }
      return { items: [], page: 1, hasMore: false };
    });

    const result: TvHomePayload = await mockProvider.getDirectHome();

    // Hero candidate should fall back to seriesItems[0]
    expect(result.hero).toBeDefined();
    expect(result.hero.title).toBe('series Movie 1');

    // top-10 rail requires latestItems.length >= 4 -> omitted
    expect(result.sections.some((s: HomeSection) => s.id === 'top-10')).toBe(false);

    // series rail should still exist with split variant
    const series = result.sections.find((s: HomeSection) => s.id === 'series');
    expect(series).toBeDefined();
    expect(series?.variant).toBe('split');
    expect(series?.items).toHaveLength(8);

    // landscape rail falls back to singleItems.slice(0, 10) (length 8 >= 4)
    const landscape = result.sections.find((s: HomeSection) => s.id === 'landscape-trending');
    expect(landscape).toBeDefined();
    expect(landscape?.variant).toBe('landscape');
    expect(landscape?.items).toHaveLength(8);

    // single rail exists
    const single = result.sections.find((s: HomeSection) => s.id === 'single');
    expect(single).toBeDefined();
    expect(single?.variant).toBe('standard');
  });

  it('Case 3: series feed fails/empty, but latest has 20 items (split rail fallback partition)', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      if (kind === 'latest') {
        return { items: Array.from({ length: 20 }, (_, i) => createMockMovie('latest', i + 1)), page: 1, hasMore: false };
      }
      if (kind === 'series') throw new Error('Series feed network timeout');
      return { items: [], page: 1, hasMore: false };
    });

    const result: TvHomePayload = await mockProvider.getDirectHome();

    expect(result.hero.title).toBe('latest Movie 1');

    // top-10 is present (items 0..9)
    const top10 = result.sections.find((s: HomeSection) => s.id === 'top-10');
    expect(top10).toBeDefined();
    expect(top10?.items).toHaveLength(10);

    // Series rail uses partitioned latest items (latestItems.length >= 16 -> items 10..17, count 8)
    const series = result.sections.find((s: HomeSection) => s.id === 'series');
    expect(series).toBeDefined();
    expect(series?.variant).toBe('split');
    expect(series?.items).toHaveLength(8);
    expect(series?.items[0].title).toBe('latest Movie 11');

    // Landscape rail uses remaining latest items (latestItems.slice(10, 22), count 10)
    const landscape = result.sections.find((s: HomeSection) => s.id === 'landscape-trending');
    expect(landscape).toBeDefined();
    expect(landscape?.variant).toBe('landscape');
    expect(landscape?.items).toHaveLength(10);
  });

  it('Case 4: series has fewer than 4 items and latest has fewer than 16 (split rail safely omitted)', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      if (kind === 'latest') {
        return { items: Array.from({ length: 6 }, (_, i) => createMockMovie('latest', i + 1)), page: 1, hasMore: false };
      }
      if (kind === 'series') {
        return { items: Array.from({ length: 2 }, (_, i) => createMockMovie('series', i + 1)), page: 1, hasMore: false };
      }
      return { items: [], page: 1, hasMore: false };
    });

    const result: TvHomePayload = await mockProvider.getDirectHome();

    // top-10 is present (length 6 >= 4, sliced to 6 items)
    const top10 = result.sections.find((s: HomeSection) => s.id === 'top-10');
    expect(top10).toBeDefined();
    expect(top10?.items).toHaveLength(6);

    // series rail should be omitted (seriesItems < 4 and latestItems < 16)
    expect(result.sections.some((s: HomeSection) => s.id === 'series')).toBe(false);

    // landscape rail should be omitted (latestItems.length <= 10 and singleItems is empty)
    expect(result.sections.some((s: HomeSection) => s.id === 'landscape-trending')).toBe(false);
  });

  it('Case 5: Only 1 single item available across entire upstream', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      if (kind === 'single') {
        return { items: [createMockMovie('single', 1)], page: 1, hasMore: false };
      }
      return { items: [], page: 1, hasMore: false };
    });

    const result: TvHomePayload = await mockProvider.getDirectHome();

    // Hero candidate falls back to singleItems[0]
    expect(result.hero.title).toBe('single Movie 1');

    // Only the 'single' rail is present (1 item)
    expect(result.sections).toHaveLength(1);
    expect(result.sections[0].id).toBe('single');
    expect(result.sections[0].variant).toBe('standard');
    expect(result.sections[0].items).toHaveLength(1);
  });

  it('Case 6: ALL upstream arrays are completely empty (clean error throw)', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockResolvedValue({ items: [], page: 1, hasMore: false });

    await expect(mockProvider.getDirectHome()).rejects.toThrow(
      'Không lấy được dữ liệu phim trang chủ từ nguồn công khai'
    );
  });

  it('Case 7: Upstream feeds throw unhandled rejections / network exceptions (Promise.allSettled survival)', async () => {
    const mockProvider = Object.create(directMovieProvider);
    mockProvider.getCatalog = vi.fn().mockImplementation(async (kind: string) => {
      if (kind === 'latest') throw new Error('DNS resolution failure for phimapi.com');
      if (kind === 'series') throw new Error('500 Internal Server Error');
      if (kind === 'single') {
        return { items: Array.from({ length: 5 }, (_, i) => createMockMovie('single', i + 1)), page: 1, hasMore: false };
      }
      throw new Error('Timeout');
    });

    // Should survive because singleRes succeeded
    const result: TvHomePayload = await mockProvider.getDirectHome();
    expect(result.hero.title).toBe('single Movie 1');
    expect(result.sections.some((s: HomeSection) => s.id === 'single')).toBe(true);
  });
});

describe('M1 Challenger: Mock Catalog demoHome Parity Verification', () => {
  it('contains exactly 5 distinct rails matching Cno.to multi-rhythm specifications', () => {
    expect(demoHome.sections).toHaveLength(5);

    const variants = demoHome.sections.map((s) => s.variant);
    expect(variants).toEqual(['continue', 'top10', 'split', 'landscape', 'standard']);
  });

  it('verifies Rail 0 (continue-watching) has progressPercent and remainingTime', () => {
    const rail = demoHome.sections[0];
    expect(rail.id).toBe('continue-watching');
    expect(rail.variant).toBe('continue');
    expect(rail.items.length).toBeGreaterThanOrEqual(3);
    rail.items.forEach((item) => {
      expect(item.progressPercent).toBeGreaterThan(0);
      expect(item.remainingTime).toBeDefined();
      expect(typeof item.remainingTime).toBe('string');
    });
  });

  it('verifies Rail 1 (top-10) has strictly 10 items with ranks 1 through 10', () => {
    const rail = demoHome.sections[1];
    expect(rail.id).toBe('top-10');
    expect(rail.variant).toBe('top10');
    expect(rail.items).toHaveLength(10);
    rail.items.forEach((item, index) => {
      expect(item.rank).toBe(index + 1);
      expect(item.poster?.src).toBeDefined();
    });
  });

  it('verifies Rail 2 (cno-split-spotlight) has split variant and enriched metadata', () => {
    const rail = demoHome.sections[2];
    expect(rail.id).toBe('cno-split-spotlight');
    expect(rail.variant).toBe('split');
    expect(rail.items.length).toBeGreaterThanOrEqual(6);
    rail.items.forEach((item) => {
      expect(item.genres).toBeDefined();
      expect(item.genres!.length).toBeGreaterThan(0);
      expect(item.rating).toBeGreaterThan(0);
      expect(item.durationLabel).toBeDefined();
    });
  });

  it('verifies Rail 3 (cno-landscape-movies) has landscape variant with 16:9 backdrops', () => {
    const rail = demoHome.sections[3];
    expect(rail.id).toBe('cno-landscape-movies');
    expect(rail.variant).toBe('landscape');
    expect(rail.items.length).toBeGreaterThanOrEqual(6);
    rail.items.forEach((item) => {
      expect(item.backdrop?.src).toBeDefined();
    });
  });

  it('verifies Rail 4 (recommended) has standard portrait variant', () => {
    const rail = demoHome.sections[4];
    expect(rail.id).toBe('recommended');
    expect(rail.variant).toBe('standard');
    expect(rail.items.length).toBeGreaterThanOrEqual(6);
  });

  it('verifies Hero feature contains enriched Cno.to metadata', () => {
    const { hero } = demoHome;
    expect(hero.rating).toBe(8.9);
    expect(hero.matchScore).toBe(99);
    expect(hero.contentRating).toBe('T16');
    expect(hero.durationLabel).toBe('2 giờ 08 phút');
    expect(hero.badges).toEqual(['4K UHD', 'Dolby Vision', '5.1', 'Vietsub']);
    expect(hero.genres).toEqual(['Khoa học viễn tưởng', 'Phiêu lưu']);
    expect(hero.poster.src).toBeDefined();
    expect(hero.backdrop?.src).toBeDefined();
  });
});

describe('M1 Challenger: Design Tokens & CSS Verification (tokens.css)', () => {
  const tokensPath = path.resolve(__dirname, '../../apps/tv-ui/src/styles/tokens.css');
  const tokensCss = fs.readFileSync(tokensPath, 'utf-8');

  it('verifies Cinema OLED deep pure black canvas (--color-canvas: #000000;)', () => {
    expect(tokensCss).toMatch(/--color-canvas:\s*#000000;/);
    // Ensure FlexPhim Web grey #141414 is NOT used for canvas
    expect(tokensCss).not.toMatch(/--color-canvas:\s*#141414;/);
  });

  it('verifies Cno.to card background color (--color-cno-card: #1c1c1e;)', () => {
    expect(tokensCss).toMatch(/--color-cno-card:\s*#1c1c1e;/);
  });

  it('verifies 15px/11px frosted glass pill radii', () => {
    expect(tokensCss).toMatch(/--radius-cno-pill:\s*15px;/);
    expect(tokensCss).toMatch(/--radius-cno-pill-inner:\s*11px;/);
  });

  it('verifies 14px card and 8px inner poster radii', () => {
    expect(tokensCss).toMatch(/--radius-cno-card:\s*14px;/);
    expect(tokensCss).toMatch(/--radius-cno-poster-inner:\s*8px;/);
  });

  it('verifies Top 10 solid white numeral tokens', () => {
    expect(tokensCss).toMatch(/--top10-cno-numeral-weight:\s*900;/);
    expect(tokensCss).toMatch(/--top10-cno-numeral-color:\s*#ffffff;/);
    expect(tokensCss).toMatch(/--top10-cno-numeral-size:\s*clamp\(36px,\s*3\.2vw,\s*44px\);/);
  });

  it('verifies focus elevation tokens (--focus-cno-scale: scale(1.08);)', () => {
    expect(tokensCss).toMatch(/--focus-cno-scale:\s*scale\(1\.08\);/);
    expect(tokensCss).toMatch(/--focus-cno-card-glow:\s*0\s+0\s+0\s+3\.5px\s+#ffffff/);
  });

  it('verifies rail track dimensions for 16:9 cards', () => {
    expect(tokensCss).toMatch(/--rail-cno-landscape-width:\s*clamp\(280px,\s*22vw,\s*380px\);/);
    expect(tokensCss).toMatch(/--rail-cno-split-width:\s*clamp\(280px,\s*22vw,\s*380px\);/);
    expect(tokensCss).toMatch(/--rail-cno-track-padding:\s*24px\s+var\(--page-gutter\)\s+36px;/);
  });

  it('verifies frosted glass backdrop filter tokens', () => {
    expect(tokensCss).toMatch(/--glass-cno-blur:\s*blur\(28px\)\s+saturate\(180%\);/);
    expect(tokensCss).toMatch(/--glass-cno-pill-bg:\s*rgba\(20,\s*20,\s*22,\s*0\.75\);/);
    expect(tokensCss).toMatch(/--glass-cno-pill-border:\s*rgba\(255,\s*255,\s*255,\s*0\.12\);/);
  });
});
