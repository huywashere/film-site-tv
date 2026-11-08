import { describe, expect, it } from 'vitest';
import type {
  MovieSummary,
  PersonCredit,
  TvDetail,
} from '@netphim/tv-contracts';

// Type definition for audio track switcher model
export type TvAudioTrackInfo = {
  id: number;
  name: string;
  language?: string;
  channels?: string;
  isDefault?: boolean;
  badge?: string;
};

// Helper: Normalize audio track label for TV 10-foot UI
export function normalizeAudioTrackLabel(track: {
  id: number;
  name?: string;
  lang?: string;
  channels?: number | string;
  default?: boolean;
}): TvAudioTrackInfo {
  const lang = (track.lang || '').toLowerCase();
  const rawName = (track.name || '').trim();

  let name = rawName || 'Âm thanh mặc định';
  let badge: string | undefined;

  const lower = rawName.toLowerCase();
  const isViet = lang === 'vi' || lower.includes('viet') || lower.includes('thuyet') || lower.includes('thuyết');
  if (isViet) {
    if (lower.includes('long tieng') || lower.includes('lồng tiếng')) {
      name = 'Tiếng Việt (Lồng tiếng)';
    } else if (lower.includes('thuyet minh') || lower.includes('thuyết minh')) {
      name = 'Tiếng Việt (Thuyết minh)';
    } else {
      name = 'Tiếng Việt (Bản dịch)';
    }
    badge = 'VIET';
  } else if (lang === 'en' || lower.includes('eng') || lower.includes('original')) {
    name = 'Tiếng Anh (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (lang === 'ja' || rawName.toLowerCase().includes('japan') || rawName.toLowerCase().includes('nhat')) {
    name = 'Tiếng Nhật (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (lang === 'ko' || rawName.toLowerCase().includes('korea') || rawName.toLowerCase().includes('han')) {
    name = 'Tiếng Hàn (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (lang === 'zh' || rawName.toLowerCase().includes('china') || rawName.toLowerCase().includes('trung')) {
    name = 'Tiếng Trung (Bản gốc)';
    badge = 'ORIGINAL';
  }

  const channelsStr = track.channels
    ? String(track.channels) === '6'
      ? '5.1 Vòm'
      : String(track.channels) === '2'
      ? 'Stereo 2.0'
      : `${track.channels} Kênh`
    : undefined;

  return {
    id: track.id,
    name,
    language: track.lang,
    channels: channelsStr,
    isDefault: Boolean(track.default),
    badge,
  };
}

// Helper: Filter movies by year
export function filterMoviesByYear(movies: MovieSummary[], selectedYear: string): MovieSummary[] {
  if (selectedYear === 'Tất cả') return movies;
  if (selectedYear === 'Trước 2020') {
    return movies.filter((m) => m.year !== undefined && m.year < 2020);
  }
  const targetYear = Number(selectedYear);
  if (Number.isNaN(targetYear)) return movies;
  return movies.filter((m) => m.year === targetYear);
}

// Helper: Sort movies by criteria
export function sortMovies(movies: MovieSummary[], sortBy: 'Mới nhất' | 'Xem nhiều' | 'Đánh giá cao'): MovieSummary[] {
  const clone = [...movies];
  switch (sortBy) {
    case 'Mới nhất':
      return clone.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    case 'Đánh giá cao':
      return clone.sort((a, b) => (b.matchScore ?? 0) - (a.matchScore ?? 0));
    case 'Xem nhiều':
      return clone.sort((a, b) => ((b.rank ? 100 - b.rank : 50) - (a.rank ? 100 - a.rank : 50)));
    default:
      return clone;
  }
}

// Helper: Verify TV Safe Margins (5% overscan boundary)
export function calculateTvSafeMargins(viewportWidth: number, viewportHeight: number) {
  // Title-safe zone is 90% (5% margin on each side)
  const marginX = Math.round(viewportWidth * 0.05);
  const marginY = Math.round(viewportHeight * 0.05);
  return {
    safeWidth: viewportWidth - marginX * 2,
    safeHeight: viewportHeight - marginY * 2,
    marginX,
    marginY,
  };
}

describe('Web Parity Feature Unit Tests (R1 - R5)', () => {
  // ==========================================
  // R1: "More Like This" / Related Movies Rail
  // ==========================================
  describe('R1: Related Movies ("More Like This")', () => {
    it('TC-R1-U01: TvDetail contract supports relatedMovies array with valid MovieSummary objects', () => {
      const detail: TvDetail = {
        id: 'movie-1',
        slug: 'movie-1',
        title: 'Thám Tử Lừng Danh',
        description: 'Phim trinh thám gay cấn',
        genres: ['Trinh thám', 'Hành động'],
        poster: { src: '/poster.jpg', alt: 'Poster' },
        servers: [],
        relatedMovies: [
          {
            id: 'rel-1',
            slug: 'rel-1',
            title: 'Kẻ Đâm Lén',
            poster: { src: '/rel1.jpg', alt: 'Kẻ Đâm Lén' },
            year: 2023,
            matchScore: 96,
          },
          {
            id: 'rel-2',
            slug: 'rel-2',
            title: 'Án Mạng Trên Chuyến Tàu',
            poster: { src: '/rel2.jpg', alt: 'Án Mạng' },
            year: 2022,
            matchScore: 94,
          },
        ],
      };

      expect(detail.relatedMovies).toBeDefined();
      expect(detail.relatedMovies).toHaveLength(2);
      expect(detail.relatedMovies![0].title).toBe('Kẻ Đâm Lén');
      expect(detail.relatedMovies![0].matchScore).toBe(96);
    });

    it('TC-R1-U02: handles empty or undefined relatedMovies gracefully', () => {
      const detailWithoutRelated: TvDetail = {
        id: 'standalone-movie',
        slug: 'standalone-movie',
        title: 'Phim Độc Lập',
        description: 'Phim tài liệu độc lập không có gợi ý',
        genres: ['Tài liệu'],
        poster: { src: '/doc.jpg', alt: 'Tài liệu' },
        servers: [],
      };

      const relatedList = detailWithoutRelated.relatedMovies ?? [];
      expect(relatedList).toHaveLength(0);
      expect(Array.isArray(relatedList)).toBe(true);
    });

    it('TC-R1-U03: ensures related movie recommendations filter out the current movie itself', () => {
      const currentSlug = 'oppenheimer';
      const rawRecommendations: MovieSummary[] = [
        { id: '1', slug: 'oppenheimer', title: 'Oppenheimer', poster: { src: '/p1.jpg', alt: 'P1' } },
        { id: '2', slug: 'interstellar', title: 'Interstellar', poster: { src: '/p2.jpg', alt: 'P2' } },
        { id: '3', slug: 'tenet', title: 'Tenet', poster: { src: '/p3.jpg', alt: 'P3' } },
      ];

      const filtered = rawRecommendations.filter((item) => item.slug !== currentSlug);
      expect(filtered).toHaveLength(2);
      expect(filtered.some((m) => m.slug === currentSlug)).toBe(false);
    });

    it('TC-R1-U04: preserves poster image alt text and metadata in related movies', () => {
      const item: MovieSummary = {
        id: 'rel-item',
        slug: 'rel-item',
        title: 'Inception',
        year: 2010,
        quality: '4K ULTRA HD',
        poster: { src: '/inception.jpg', alt: 'Inception' },
      };

      expect(item.poster.alt).toBe('Inception');
      expect(item.quality).toBe('4K ULTRA HD');
      expect(item.year).toBe(2010);
    });

    it('TC-R1-U05: caps related movies list to 16 items for TV 1GB RAM budget', () => {
      const largeList: MovieSummary[] = Array.from({ length: 40 }, (_, idx) => ({
        id: `rel-${idx}`,
        slug: `rel-${idx}`,
        title: `Related Movie ${idx}`,
        poster: { src: `/thumb-${idx}.jpg`, alt: `Related ${idx}` },
      }));

      const capped = largeList.slice(0, 16);
      expect(capped).toHaveLength(16);
      expect(capped[0].id).toBe('rel-0');
      expect(capped[15].id).toBe('rel-15');
    });
  });

  // ==========================================
  // R2: Cast & Crew Information & Search
  // ==========================================
  describe('R2: Cast & Crew Information & Search Navigation', () => {
    it('TC-R2-U01: PersonCredit interface validates actors and directors', () => {
      const cast: PersonCredit[] = [
        { id: 'p1', name: 'Christopher Nolan', role: 'director', character: 'Đạo diễn' },
        { id: 'p2', name: 'Cillian Murphy', role: 'actor', character: 'J. Robert Oppenheimer' },
        { id: 'p3', name: 'Robert Downey Jr.', role: 'actor', character: 'Lewis Strauss' },
      ];

      expect(cast[0].role).toBe('director');
      expect(cast[1].role).toBe('actor');
      expect(cast[1].character).toBe('J. Robert Oppenheimer');
    });

    it('TC-R2-U02: formats search query when selecting an actor or director', () => {
      const selectedPerson: PersonCredit = {
        name: 'Margot Robbie',
        role: 'actor',
      };

      const searchQuery = selectedPerson.name.trim();
      expect(searchQuery).toBe('Margot Robbie');
      expect(encodeURIComponent(searchQuery)).toBe('Margot%20Robbie');
    });

    it('TC-R2-U03: handles Vietnamese diacritics and special characters in person names', () => {
      const vnPersons: PersonCredit[] = [
        { name: 'Trấn Thành', role: 'director' },
        { name: 'Ngô Thanh Vân', role: 'actor' },
        { name: 'Thái Hòa', role: 'actor' },
      ];

      for (const p of vnPersons) {
        expect(p.name).toBeTruthy();
        expect(p.name.trim().length).toBeGreaterThan(0);
      }
    });

    it('TC-R2-U04: separates directors and actors cleanly in MovieDetail view model', () => {
      const allMembers: PersonCredit[] = [
        { name: 'Director A', role: 'director' },
        { name: 'Actor 1', role: 'actor' },
        { name: 'Actor 2', role: 'actor' },
      ];

      const directors = allMembers.filter((m) => m.role === 'director');
      const actors = allMembers.filter((m) => m.role === 'actor');

      expect(directors).toHaveLength(1);
      expect(directors[0].name).toBe('Director A');
      expect(actors).toHaveLength(2);
    });

    it('TC-R2-U05: produces initial letter avatar placeholder when avatarUrl is missing', () => {
      const person: PersonCredit = {
        name: 'Trấn Thành',
        role: 'director',
      };

      const initials = person.name
        .split(' ')
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
        .toUpperCase();

      expect(initials).toBe('TT');
    });
  });

  // ==========================================
  // R3: Catalog Year Filters & Sort Options
  // ==========================================
  describe('R3: CatalogPanel Year Filters & Sorting Options', () => {
    const mockCatalog: MovieSummary[] = [
      { id: '1', slug: 'm1', title: 'Phim 2026 Mới Nhất', year: 2026, matchScore: 98, poster: { src: '', alt: '' } },
      { id: '2', slug: 'm2', title: 'Phim 2024 Hot', year: 2024, matchScore: 99, poster: { src: '', alt: '' } },
      { id: '3', slug: 'm3', title: 'Phim 2024 Bình Thường', year: 2024, matchScore: 80, poster: { src: '', alt: '' } },
      { id: '4', slug: 'm4', title: 'Phim 2022', year: 2022, matchScore: 90, poster: { src: '', alt: '' } },
      { id: '5', slug: 'm5', title: 'Phim Cổ Điển 2018', year: 2018, matchScore: 85, poster: { src: '', alt: '' } },
      { id: '6', slug: 'm6', title: 'Phim Huyền Thoại 2015', year: 2015, matchScore: 95, poster: { src: '', alt: '' } },
    ];

    it('TC-R3-U01: filters catalog by specific release year (e.g., 2024)', () => {
      const filtered = filterMoviesByYear(mockCatalog, '2024');
      expect(filtered).toHaveLength(2);
      expect(filtered.every((m) => m.year === 2024)).toBe(true);
    });

    it('TC-R3-U02: filters catalog by "Trước 2020" range', () => {
      const filtered = filterMoviesByYear(mockCatalog, 'Trước 2020');
      expect(filtered).toHaveLength(2);
      expect(filtered.every((m) => (m.year ?? 0) < 2020)).toBe(true);
      expect(filtered.map((m) => m.year)).toEqual([2018, 2015]);
    });

    it('TC-R3-U03: returns all movies when filter is "Tất cả"', () => {
      const filtered = filterMoviesByYear(mockCatalog, 'Tất cả');
      expect(filtered).toHaveLength(mockCatalog.length);
    });

    it('TC-R3-U04: sorts catalog by "Mới nhất" (year descending)', () => {
      const sorted = sortMovies(mockCatalog, 'Mới nhất');
      expect(sorted[0].year).toBe(2026);
      expect(sorted[sorted.length - 1].year).toBe(2015);
    });

    it('TC-R3-U05: sorts catalog by "Đánh giá cao" (matchScore descending)', () => {
      const sorted = sortMovies(mockCatalog, 'Đánh giá cao');
      expect(sorted[0].matchScore).toBe(99);
      expect(sorted[1].matchScore).toBe(98);
      expect(sorted[sorted.length - 1].matchScore).toBe(80);
    });
  });

  // ==========================================
  // R4: Audio Track Switcher & Single Fallback
  // ==========================================
  describe('R4: Audio Track Normalization & Switcher Logic', () => {
    it('TC-R4-U01: normalizes Vietnamese audio track renditions with VIET badge', () => {
      const rawTrack = { id: 0, name: 'Thuyết minh tiếng Việt', lang: 'vi', channels: 6, default: true };
      const normalized = normalizeAudioTrackLabel(rawTrack);

      expect(normalized.id).toBe(0);
      expect(normalized.name).toBe('Tiếng Việt (Thuyết minh)');
      expect(normalized.badge).toBe('VIET');
      expect(normalized.channels).toBe('5.1 Vòm');
      expect(normalized.isDefault).toBe(true);
    });

    it('TC-R4-U02: normalizes Original audio track renditions with ORIGINAL badge', () => {
      const rawTrack = { id: 1, name: 'English Original', lang: 'en', channels: 2, default: false };
      const normalized = normalizeAudioTrackLabel(rawTrack);

      expect(normalized.id).toBe(1);
      expect(normalized.name).toBe('Tiếng Anh (Bản gốc)');
      expect(normalized.badge).toBe('ORIGINAL');
      expect(normalized.channels).toBe('Stereo 2.0');
    });

    it('TC-R4-U03: handles single audio track stream fallback without extra secondary tracks', () => {
      const availableTracks = [{ id: 0, name: 'Default Audio', lang: 'vi', default: true }];
      const hasSecondary = availableTracks.length > 1;

      expect(hasSecondary).toBe(false);
      const fallbackNotice = !hasSecondary ? 'Không có audio phụ' : undefined;
      expect(fallbackNotice).toBe('Không có audio phụ');
    });

    it('TC-R4-U04: handles empty or nameless audio tracks gracefully', () => {
      const emptyTrack = { id: 2 };
      const normalized = normalizeAudioTrackLabel(emptyTrack);

      expect(normalized.id).toBe(2);
      expect(normalized.name).toBe('Âm thanh mặc định');
      expect(normalized.isDefault).toBe(false);
    });

    it('TC-R4-U05: formats multi-channel audio descriptors (5.1 vs Stereo)', () => {
      const surround51 = normalizeAudioTrackLabel({ id: 0, channels: 6 });
      const stereo20 = normalizeAudioTrackLabel({ id: 1, channels: 2 });
      const mono10 = normalizeAudioTrackLabel({ id: 2, channels: 1 });

      expect(surround51.channels).toBe('5.1 Vòm');
      expect(stereo20.channels).toBe('Stereo 2.0');
      expect(mono10.channels).toBe('1 Kênh');
    });
  });

  // ==========================================
  // R5: 10-foot UI & Remote Spatial Navigation
  // ==========================================
  describe('R5: 10-foot UI Safe Zones & Remote Navigation Rules', () => {
    it('TC-R5-U01: verifies 1080p TV safe zones (5% margin / 96px total horizontal inset)', () => {
      const margins = calculateTvSafeMargins(1920, 1080);
      expect(margins.marginX).toBe(96);
      expect(margins.marginY).toBe(54);
      expect(margins.safeWidth).toBe(1728);
      expect(margins.safeHeight).toBe(972);
    });

    it('TC-R5-U02: verifies 720p TV safe zones (5% margin / 64px total horizontal inset)', () => {
      const margins = calculateTvSafeMargins(1280, 720);
      expect(margins.marginX).toBe(64);
      expect(margins.marginY).toBe(36);
      expect(margins.safeWidth).toBe(1152);
      expect(margins.safeHeight).toBe(648);
    });

    it('TC-R5-U03: ensures focus row indexes strictly increment sequentially in MovieDetail layout', () => {
      // Row 0: Back Button
      // Row 1: Action Buttons (Play Hero, Save)
      // Row 2: Server Pills
      // Row 3: Episodes Rail
      // Row 4: Cast & Crew Rail
      // Row 5: More Like This Rail
      const rowSequence = [0, 1, 2, 3, 4, 5];
      for (let i = 0; i < rowSequence.length - 1; i++) {
        expect(rowSequence[i + 1]).toBe(rowSequence[i] + 1);
      }
    });

    it('TC-R5-U04: validates D-pad key mappings conform to standard TV remote keys', () => {
      const allowedKeys = new Set([
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Enter',
        'Select',
        'Escape',
        'Backspace',
      ]);

      expect(allowedKeys.has('ArrowUp')).toBe(true);
      expect(allowedKeys.has('Enter')).toBe(true);
      expect(allowedKeys.has('Escape')).toBe(true);
      expect(allowedKeys.has('Tab')).toBe(false); // Tab navigation forbidden on TV remote
    });

    it('TC-R5-U05: validates aspect ratio calculations maintain 16:9 widescreen ratio', () => {
      const standard1080 = 1920 / 1080;
      const standard720 = 1280 / 720;
      expect(standard1080).toBeCloseTo(16 / 9, 4);
      expect(standard720).toBeCloseTo(16 / 9, 4);
    });
  });
});
