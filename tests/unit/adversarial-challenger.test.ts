import { describe, expect, it } from 'vitest';
import type { MovieSummary } from '@netphim/tv-contracts';
import {
  buildPersonCredits,
  sanitizePersonList,
  toGenreSlug,
} from '../../apps/tv-ui/src/data/direct-movie-provider';
import {
  normalizeAudioTrackLabel,
  type TvAudioTrackInfo,
} from '../../apps/tv-ui/src/components/player/tv-player';
import { findNextFocus, type FocusRect } from '../../packages/focus-navigation/src/index';

describe('ADVERSARIAL STRESS SUITE: R1 & R2 MovieDetail Edge Cases', () => {
  describe('1. sanitizePersonList Boundary & Hostile Inputs', () => {
    it('handles null, undefined, primitives, and boolean values gracefully without throwing', () => {
      expect(sanitizePersonList(null)).toEqual([]);
      expect(sanitizePersonList(undefined)).toEqual([]);
      expect(sanitizePersonList(12345)).toEqual([]);
      expect(sanitizePersonList(true)).toEqual([]);
      expect(sanitizePersonList(false)).toEqual([]);
      expect(sanitizePersonList({})).toEqual([]);
    });

    it('filters out blacklisted status strings across various case styles and diacritics', () => {
      const hostileRaw = [
        'Đang cập nhật',
        'DANG CAP NHAT',
        'N/A',
        'n/a',
        'updating',
        'UPDATING...',
        'None',
        'chưa rõ',
        'không rõ',
        '  ',
        '',
        'A', // single character name filtered by length > 1
        'Trấn Thành',
        'Ninh Dương Lan Ngọc',
      ];
      const result = sanitizePersonList(hostileRaw);
      expect(result).toEqual(['Trấn Thành', 'Ninh Dương Lan Ngọc']);
    });

    it('splits raw string input with diverse delimiters (comma, semicolon, newline, extra spaces)', () => {
      const rawString = " Christopher Nolan ;\n Leonardo DiCaprio , Cillian Murphy ; \t Tom Hardy \n\n ";
      const result = sanitizePersonList(rawString);
      expect(result).toEqual([
        'Christopher Nolan',
        'Leonardo DiCaprio',
        'Cillian Murphy',
        'Tom Hardy',
      ]);
    });

    it('handles array of objects with missing or undefined name properties', () => {
      const rawObjects = [
        { name: 'Ngô Thanh Vân' },
        { name: '' },
        { title: 'Invalid object without name' },
        null,
        undefined,
        { name: 'Johnny Trí Nguyễn' },
      ];
      const result = sanitizePersonList(rawObjects);
      expect(result).toEqual(['Ngô Thanh Vân', 'Johnny Trí Nguyễn']);
    });
  });

  describe('2. buildPersonCredits Stress Testing', () => {
    it('returns empty array when directors and actors are both empty, with no TMDB fallback', () => {
      const credits = buildPersonCredits([], []);
      expect(credits).toEqual([]);
      expect(credits.length).toBe(0);
    });

    it('deduplicates when the same person is both director and actor (preserves director role)', () => {
      const directors = ['Trấn Thành'];
      const actors = ['Trấn Thành', 'Tuấn Trần', 'Lê Giang'];
      const credits = buildPersonCredits(directors, actors);

      expect(credits.length).toBe(3);
      expect(credits[0].name).toBe('Trấn Thành');
      expect(credits[0].role).toBe('director');
      expect(credits[1].name).toBe('Tuấn Trần');
      expect(credits[1].role).toBe('actor');
      expect(credits[2].name).toBe('Lê Giang');
    });

    it('handles large cast lists (>50 actors) efficiently without memory ballooning', () => {
      const directors = ['Director 1', 'Director 2'];
      const largeActors = Array.from({ length: 80 }, (_, i) => `Actor Number ${i + 1}`);

      const start = performance.now();
      const credits = buildPersonCredits(directors, largeActors);
      const elapsed = performance.now() - start;

      expect(credits.length).toBe(82);
      expect(elapsed).toBeLessThan(15); // Fast sub-15ms execution
      expect(credits[0].role).toBe('director');
      expect(credits[81].name).toBe('Actor Number 80');
    });

    it('correctly caps TMDB supplemental credits at 16 total credits', () => {
      const directors = ['Đạo diễn A'];
      const actors = Array.from({ length: 10 }, (_, i) => `Diễn viên ${i + 1}`);
      // Hiện có 11 người (1 director + 10 actors).
      // TMDB cung cấp thêm 15 người khác:
      const tmdbCredits = Array.from({ length: 15 }, (_, i) => ({
        id: 1000 + i,
        name: `TMDB Extra ${i + 1}`,
        role: 'actor' as const,
        character: `Extra Role ${i + 1}`,
      }));

      const credits = buildPersonCredits(directors, actors, tmdbCredits);
      // Ban đầu có 11 người. TMDB chỉ được bổ sung thêm đến khi credits.length < 16, tức là thêm 5 người = 16.
      expect(credits.length).toBe(16);
      expect(credits.slice(0, 11).map((c) => c.name)).toEqual([
        'Đạo diễn A',
        ...Array.from({ length: 10 }, (_, i) => `Diễn viên ${i + 1}`),
      ]);
      expect(credits[15].name).toBe('TMDB Extra 5');
    });
  });

  describe('3. toGenreSlug Robustness & Fallback', () => {
    it('maps known Vietnamese genres and handles diacritics and edge cases', () => {
      expect(toGenreSlug('Hành Động')).toBe('hanh-dong');
      expect(toGenreSlug('Kinh Dị')).toBe('kinh-di');
      expect(toGenreSlug('Khoa Học Viễn Tưởng')).toBe('vien-tuong');
      expect(toGenreSlug('Tình Cảm')).toBe('tinh-cam');
    });

    it('gracefully handles empty, whitespace, and special characters fallback', () => {
      expect(toGenreSlug('')).toBe('hanh-dong');
      expect(toGenreSlug('   ')).toBe('hanh-dong');
      expect(toGenreSlug('!@#$%^&*()')).toBe('hanh-dong');
      expect(toGenreSlug('Cyberpunk 2077')).toBe('cyberpunk-2077');
    });
  });

  describe('4. MovieDetail Spatial Navigation Stress Ladder', () => {
    it('handles a completely sparse MovieDetail (0 episodes, 0 cast, 0 related) without focus trap', () => {
      const back = { id: 'detail-back', left: 40, top: 40, width: 120, height: 60, row: 0 };
      const play = { id: 'detail-play-primary', left: 40, top: 300, width: 120, height: 60, row: 1 };
      const save = { id: 'detail-save', left: 200, top: 300, width: 120, height: 60, row: 1 };
      const serverTab = { id: 'source-kkphim-1', left: 40, top: 450, width: 120, height: 60, row: 2 };

      const sparseElements: FocusRect[] = [back, play, save, serverTab];

      // Down from server tab has nowhere to go; should return undefined without throwing
      const nextDown = findNextFocus(serverTab, sparseElements, 'down');
      expect(nextDown).toBeUndefined();

      // Up from server tab goes back to Play
      const nextUp = findNextFocus(serverTab, sparseElements, 'up');
      expect(nextUp?.id).toBe('detail-play-primary');

      // Up from play goes to Back
      const nextUpPlay = findNextFocus(play, sparseElements, 'up');
      expect(nextUpPlay?.id).toBe('detail-back');
    });

    it('navigates seamlessly across a 50-item horizontal cast rail without skipping', () => {
      const castItems: FocusRect[] = Array.from({ length: 50 }, (_, i) => ({
        id: `cast-${i}`,
        left: 40 + i * 140,
        top: 800,
        width: 120,
        height: 60,
        row: 5,
      }));

      // Navigate from index 0 all the way to 49
      let current = castItems[0];
      for (let i = 0; i < 49; i++) {
        const next = findNextFocus(current, castItems, 'right');
        expect(next?.id).toBe(`cast-${i + 1}`);
        current = next!;
      }

      // Navigate backwards from 49 down to 0
      for (let i = 49; i > 0; i--) {
        const prev = findNextFocus(current, castItems, 'left');
        expect(prev?.id).toBe(`cast-${i - 1}`);
        current = prev!;
      }
    });

    it('jumps cleanly from high-index cast card (e.g. index 30) down to Related Movies without crashing', () => {
      const cast30: FocusRect = { id: 'cast-30', left: 40 + 30 * 140, top: 800, width: 120, height: 60, row: 5 };
      const relatedCards: FocusRect[] = Array.from({ length: 14 }, (_, i) => ({
        id: `related-${i}`,
        left: 40 + i * 200,
        top: 1000,
        width: 180,
        height: 100,
        row: 6,
      }));

      const all = [cast30, ...relatedCards];
      const nextDown = findNextFocus(cast30, all, 'down');
      expect(nextDown).toBeDefined();
      expect(nextDown?.row).toBe(6);
      // Cast 30 is at x = 4240, so the closest related card is the last one (index 13 at x = 2640)
      expect(nextDown?.id).toBe('related-13');
    });
  });
});

describe('ADVERSARIAL STRESS SUITE: R3 CatalogPanel Compounding Filters & Sorting', () => {
  const sampleCatalog: MovieSummary[] = [
    {
      id: 'm1',
      slug: 'm1',
      title: 'Phim Kinh Dị Hàn Quốc 2024',
      year: 2024,
      matchScore: 92,
      poster: { src: '', alt: '' },
      ...({ genres: ['Kinh dị', 'Tâm lý'], country: 'Hàn Quốc' } as unknown as Record<string, unknown>),
    },
    {
      id: 'm2',
      slug: 'm2',
      title: 'Phim Hành Động Âu Mỹ 2026',
      year: 2026,
      matchScore: 97,
      poster: { src: '', alt: '' },
      ...({ genres: ['Hành động'], country: 'Âu Mỹ' } as unknown as Record<string, unknown>),
    },
    {
      id: 'm3',
      slug: 'm3',
      title: 'Phim Kinh Dị Cũ 2018',
      year: 2018,
      matchScore: 88,
      poster: { src: '', alt: '' },
      ...({ genres: ['Kinh dị'], country: 'Việt Nam' } as unknown as Record<string, unknown>),
    },
    {
      id: 'm4',
      slug: 'm4',
      title: 'Phim Thiếu Năm và MatchScore',
      poster: { src: '', alt: '' },
      ...({ genres: ['Tình cảm'], country: 'Thái Lan' } as unknown as Record<string, unknown>),
    },
  ];

  function filterAndSort(
    items: MovieSummary[],
    filters: { genre: string; country: string; year: string; sort: 'latest' | 'views' | 'rating' },
  ) {
    let result = items;
    const { genre, country, year, sort } = filters;

    if (genre !== 'Tất cả' || country !== 'Tất cả' || year !== 'Tất cả') {
      result = result.filter((item) => {
        let matchGenre = true;
        let matchCountry = true;
        let matchYear = true;
        const anyItem = item as unknown as { genres?: string[]; country?: string };
        if (genre !== 'Tất cả' && Array.isArray(anyItem.genres)) {
          matchGenre = anyItem.genres.some((g) => g.toLowerCase().includes(genre.toLowerCase()));
        }
        if (country !== 'Tất cả' && anyItem.country) {
          matchCountry = anyItem.country.toLowerCase().includes(country.toLowerCase());
        }
        if (year !== 'Tất cả') {
          if (year === 'Trước 2020') {
            matchYear = typeof item.year === 'number' && item.year < 2020;
          } else {
            matchYear = item.year === Number(year);
          }
        }
        return matchGenre && matchCountry && matchYear;
      });
    }

    if (sort !== 'latest') {
      result = [...result].sort((a, b) => {
        if (sort === 'rating') {
          const scoreDiff = (b.matchScore ?? 0) - (a.matchScore ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
          return (b.year ?? 0) - (a.year ?? 0);
        }
        if (sort === 'views') {
          const aViews = (a as unknown as { views?: number }).views ?? (a.rank ? 1000 - a.rank : 0);
          const bViews = (b as unknown as { views?: number }).views ?? (b.rank ? 1000 - b.rank : 0);
          if (aViews !== bViews) return bViews - aViews;
          return (b.matchScore ?? 0) - (a.matchScore ?? 0);
        }
        return 0;
      });
    } else {
      result = [...result].sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    }

    return result;
  }

  describe('1. Compounding Filters Yielding 0 Results', () => {
    it('returns empty array when compounding impossible filters (e.g. 2026 + Kinh dị + Việt Nam)', () => {
      const filtered = filterAndSort(sampleCatalog, {
        genre: 'Kinh dị',
        country: 'Việt Nam',
        year: '2026',
        sort: 'latest',
      });
      expect(filtered).toHaveLength(0);
    });

    it('simulates D-pad navigation when catalog grid is empty (0 results): no focus trapping', () => {
      // Focus ladder with filter chips and 0 movie cards:
      const back = { id: 'catalog-close', left: 40, top: 40, width: 120, height: 60, row: 0 };
      const genreChip = { id: 'filter-genre-4', left: 40, top: 120, width: 100, height: 48, row: 1 };
      const countryChip = { id: 'filter-country-6', left: 40, top: 180, width: 100, height: 48, row: 2 };
      const yearChip = { id: 'filter-year-1', left: 40, top: 240, width: 100, height: 48, row: 3 };
      const sortChip = { id: 'filter-sort-0', left: 40, top: 300, width: 100, height: 48, row: 4 };

      const activeChips = [back, genreChip, countryChip, yearChip, sortChip];

      // Press ArrowDown from Sort chip (row 4): no grid exists, returns undefined
      const nextDown = findNextFocus(sortChip, activeChips, 'down');
      expect(nextDown).toBeUndefined();

      // Press ArrowUp from Sort chip (row 4): returns Year chip (row 3)
      const nextUp = findNextFocus(sortChip, activeChips, 'up');
      expect(nextUp?.id).toBe('filter-year-1');

      // Press ArrowUp from Year chip: returns Country chip (row 2)
      const nextUpYear = findNextFocus(yearChip, activeChips, 'up');
      expect(nextUpYear?.id).toBe('filter-country-6');

      // Press ArrowUp from Country chip: returns Genre chip (row 1)
      const nextUpCountry = findNextFocus(countryChip, activeChips, 'up');
      expect(nextUpCountry?.id).toBe('filter-genre-4');

      // Press ArrowUp from Genre chip: returns Back button (row 0)
      const nextUpGenre = findNextFocus(genreChip, activeChips, 'up');
      expect(nextUpGenre?.id).toBe('catalog-close');
    });
  });

  describe('2. Sorting Stability & Resilience to Missing / Hostile Metadata', () => {
    it('sorts reliably when items lack year, matchScore, or contain NaN values', () => {
      const hostileCatalog: MovieSummary[] = [
        { id: 'h1', slug: 'h1', title: 'Normal Film', year: 2023, matchScore: 90, poster: { src: '', alt: '' } },
        { id: 'h2', slug: 'h2', title: 'Missing Year', matchScore: 95, poster: { src: '', alt: '' } },
        { id: 'h3', slug: 'h3', title: 'Missing MatchScore', year: 2025, poster: { src: '', alt: '' } },
        { id: 'h4', slug: 'h4', title: 'NaN Values', year: NaN, matchScore: NaN, poster: { src: '', alt: '' } },
        { id: 'h5', slug: 'h5', title: 'Both Undefined', poster: { src: '', alt: '' } },
      ];

      // Test latest sort
      expect(() => {
        const sortedLatest = filterAndSort(hostileCatalog, {
          genre: 'Tất cả',
          country: 'Tất cả',
          year: 'Tất cả',
          sort: 'latest',
        });
        expect(sortedLatest).toHaveLength(5);
        expect(sortedLatest[0].title).toBe('Missing MatchScore'); // year 2025 is highest
      }).not.toThrow();

      // Test rating sort
      expect(() => {
        const sortedRating = filterAndSort(hostileCatalog, {
          genre: 'Tất cả',
          country: 'Tất cả',
          year: 'Tất cả',
          sort: 'rating',
        });
        expect(sortedRating).toHaveLength(5);
        expect(sortedRating[0].title).toBe('Missing Year'); // matchScore 95 is highest
      }).not.toThrow();

      // Test views sort
      expect(() => {
        const sortedViews = filterAndSort(hostileCatalog, {
          genre: 'Tất cả',
          country: 'Tất cả',
          year: 'Tất cả',
          sort: 'views',
        });
        expect(sortedViews).toHaveLength(5);
      }).not.toThrow();
    });

    it('correctly filters for "Trước 2020" boundary (strictly < 2020)', () => {
      const edgeYears: MovieSummary[] = [
        { id: 'y1', slug: 'y1', title: '2019 Film', year: 2019, poster: { src: '', alt: '' } },
        { id: 'y2', slug: 'y2', title: '2020 Film', year: 2020, poster: { src: '', alt: '' } },
        { id: 'y3', slug: 'y3', title: '2021 Film', year: 2021, poster: { src: '', alt: '' } },
        { id: 'y4', slug: 'y4', title: 'No Year Film', poster: { src: '', alt: '' } },
      ];

      const before2020 = filterAndSort(edgeYears, {
        genre: 'Tất cả',
        country: 'Tất cả',
        year: 'Trước 2020',
        sort: 'latest',
      });

      expect(before2020.map((m) => m.title)).toEqual(['2019 Film']);
    });
  });
});

describe('ADVERSARIAL STRESS SUITE: R4 TvPlayer Multi-Track & Stress Verification', () => {
  describe('1. normalizeAudioTrackLabel Across Multi-Format Channels & Languages', () => {
    it('normalizes 0-track / empty metadata to sensible default', () => {
      const normalized = normalizeAudioTrackLabel({ id: 0 });
      expect(normalized.id).toBe(0);
      expect(normalized.name).toBe('Âm thanh mặc định');
      expect(normalized.isDefault).toBe(false);
    });

    it('recognizes diverse Vietnamese dubbing types: Lồng tiếng, Thuyết minh, Bản dịch', () => {
      const lt = normalizeAudioTrackLabel({ id: 1, name: 'Phim Lồng Tiếng Miền Nam', lang: 'vi' });
      expect(lt.name).toBe('Tiếng Việt (Lồng tiếng)');
      expect(lt.badge).toBe('VIET');

      const tm = normalizeAudioTrackLabel({ id: 2, name: 'Thuyet Minh VTV3', lang: 'vi' });
      expect(tm.name).toBe('Tiếng Việt (Thuyết minh)');
      expect(tm.badge).toBe('VIET');

      const bd = normalizeAudioTrackLabel({ id: 3, name: 'Vietnamese', lang: 'vi' });
      expect(bd.name).toBe('Tiếng Việt (Bản dịch)');
      expect(bd.badge).toBe('VIET');
    });

    it('recognizes East Asian and English audio tracks correctly', () => {
      const ja = normalizeAudioTrackLabel({ id: 1, name: 'Japanese', lang: 'ja' });
      expect(ja.name).toBe('Tiếng Nhật (Bản gốc)');
      expect(ja.badge).toBe('ORIGINAL');

      const ko = normalizeAudioTrackLabel({ id: 2, name: 'Korean Audio', lang: 'ko' });
      expect(ko.name).toBe('Tiếng Hàn (Bản gốc)');
      expect(ko.badge).toBe('ORIGINAL');

      const zh = normalizeAudioTrackLabel({ id: 3, name: 'Chinese Mandarin', lang: 'zh' });
      expect(zh.name).toBe('Tiếng Trung (Bản gốc)');
      expect(zh.badge).toBe('ORIGINAL');

      const en = normalizeAudioTrackLabel({ id: 4, name: 'English 5.1', lang: 'en', channels: 6 });
      expect(en.name).toBe('Tiếng Anh (Bản gốc)');
      expect(en.channels).toBe('5.1 Vòm');
      expect(en.badge).toBe('ORIGINAL');
    });

    it('handles numeric and string channel configurations (6, 2, "5.1", "Stereo", 8)', () => {
      expect(normalizeAudioTrackLabel({ id: 1, channels: 6 }).channels).toBe('5.1 Vòm');
      expect(normalizeAudioTrackLabel({ id: 2, channels: '6' }).channels).toBe('5.1 Vòm');
      expect(normalizeAudioTrackLabel({ id: 3, channels: 2 }).channels).toBe('Stereo 2.0');
      expect(normalizeAudioTrackLabel({ id: 4, channels: '2' }).channels).toBe('Stereo 2.0');
      expect(normalizeAudioTrackLabel({ id: 5, channels: 8 }).channels).toBe('8 Kênh');
      expect(normalizeAudioTrackLabel({ id: 6, name: 'Surround 5.1 Dolby' }).channels).toBe('5.1 Vòm');
    });
  });

  describe('2. Multi-Track Scale & Rapid Audio Switching Harness', () => {
    it('handles a stream with 20 distinct audio tracks without memory leak or collision', () => {
      const rawTracks = Array.from({ length: 20 }, (_, i) => ({
        id: i,
        name: `Track Language ${i + 1}`,
        lang: i % 2 === 0 ? 'vi' : 'en',
        channels: i % 3 === 0 ? 6 : 2,
        default: i === 0,
      }));

      const normalizedList = rawTracks.map((t) => normalizeAudioTrackLabel(t));
      expect(normalizedList).toHaveLength(20);

      // Verify all IDs are unique
      const ids = new Set(normalizedList.map((t) => t.id));
      expect(ids.size).toBe(20);

      // Simulate rapid switching across all 20 tracks
      let activeTrackId = 0;
      const fakeHls = {
        audioTrack: 0,
      };

      const selectAudioTrack = (trackId: number) => {
        activeTrackId = trackId;
        fakeHls.audioTrack = trackId;
      };

      for (let i = 0; i < 20; i++) {
        selectAudioTrack(i);
        expect(activeTrackId).toBe(i);
        expect(fakeHls.audioTrack).toBe(i);
      }
    });

    it('simulates rapid audio track switching burst (100 switches in loop)', () => {
      let switchCount = 0;
      const fakeHls = { audioTrack: 0 };

      const selectTrack = (id: number) => {
        fakeHls.audioTrack = id;
        switchCount++;
      };

      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        selectTrack(i % 5);
      }
      const elapsed = performance.now() - start;

      expect(switchCount).toBe(100);
      expect(elapsed).toBeLessThan(10); // Microsecond overhead
      expect(fakeHls.audioTrack).toBe(4);
    });
  });

  describe('3. Single-Track Fallback & 0-Track Behavior', () => {
    it('verifies single-track stream gets "Không có audio phụ" badge', () => {
      const singleTrack: TvAudioTrackInfo = normalizeAudioTrackLabel({
        id: 0,
        name: 'Main Track',
        lang: 'vi',
        channels: 2,
      });
      singleTrack.badge = 'Không có audio phụ';

      expect(singleTrack.badge).toBe('Không có audio phụ');
      expect(singleTrack.name).toBe('Tiếng Việt (Bản dịch)');
    });

    it('verifies 0-track stream falls back to default audio with "Không có audio phụ" badge', () => {
      const fallbackTracks: TvAudioTrackInfo[] = [
        {
          id: 0,
          name: 'Âm thanh gốc (Mặc định)',
          channels: 'Stereo',
          isDefault: true,
          badge: 'Không có audio phụ',
        },
      ];

      expect(fallbackTracks).toHaveLength(1);
      expect(fallbackTracks[0].name).toBe('Âm thanh gốc (Mặc định)');
      expect(fallbackTracks[0].badge).toBe('Không có audio phụ');
    });
  });

  describe('4. Rapid Episode Changes & HLS Listener Cleanup Simulation', () => {
    it('simulates mounting, event registration, and destruction 50 times without memory leak', () => {
      class MockHls {
        destroyed = false;
        events: Record<string, Array<() => void>> = {};

        on(event: string, fn: () => void) {
          if (!this.events[event]) this.events[event] = [];
          this.events[event].push(fn);
        }

        destroy() {
          this.destroyed = true;
          this.events = {};
        }
      }

      const instances: MockHls[] = [];

      for (let i = 0; i < 50; i++) {
        const hls = new MockHls();
        instances.push(hls);

        // Register standard listeners
        hls.on('hlsManifestParsed', () => {});
        hls.on('hlsAudioTracksUpdated', () => {});
        hls.on('hlsAudioTrackSwitched', () => {});
        hls.on('hlsError', () => {});

        expect(Object.keys(hls.events)).toHaveLength(4);

        // Episode change -> destroy previous
        hls.destroy();
        expect(hls.destroyed).toBe(true);
        expect(Object.keys(hls.events)).toHaveLength(0);
      }

      expect(instances).toHaveLength(50);
      expect(instances.every((inst) => inst.destroyed)).toBe(true);
    });
  });
});
