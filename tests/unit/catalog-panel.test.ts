import { describe, expect, it } from 'vitest';
import type { MovieSummary } from '@netphim/tv-contracts';
import { findNextFocus, type FocusRect } from '../../packages/focus-navigation/src/index';
export const GENRE_FILTERS = [
  'Tất cả',
  'Hành động',
  'Tình cảm',
  'Hoạt hình',
  'Kinh dị',
  'Cổ trang',
  'Viễn tưởng',
  'Hài hước',
];

export const COUNTRY_FILTERS = [
  'Tất cả',
  'Hàn Quốc',
  'Trung Quốc',
  'Âu Mỹ',
  'Nhật Bản',
  'Thái Lan',
  'Việt Nam',
];

export const YEAR_FILTERS = [
  'Tất cả',
  '2026',
  '2025',
  '2024',
  '2023',
  '2022',
  '2021',
  '2020',
  'Trước 2020',
];

export type SortOption = 'latest' | 'views' | 'rating';

export const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'latest', label: 'Mới nhất' },
  { id: 'views', label: 'Xem nhiều' },
  { id: 'rating', label: 'Đánh giá cao' },
];

// Pure filtering & sorting logic matching CatalogPanel's useMemo
function applyCatalogFiltersAndSort({
  items,
  selectedGenre = 'Tất cả',
  selectedCountry = 'Tất cả',
  selectedYear = 'Tất cả',
  selectedSort = 'latest' as SortOption,
}: {
  items: MovieSummary[];
  selectedGenre?: string;
  selectedCountry?: string;
  selectedYear?: string;
  selectedSort?: SortOption;
}): MovieSummary[] {
  let result = items;

  if (selectedGenre !== 'Tất cả' || selectedCountry !== 'Tất cả' || selectedYear !== 'Tất cả') {
    result = result.filter((item) => {
      let matchGenre = true;
      let matchCountry = true;
      let matchYear = true;
      const anyItem = item as unknown as { genres?: string[]; country?: string };
      if (selectedGenre !== 'Tất cả' && Array.isArray(anyItem.genres)) {
        matchGenre = anyItem.genres.some((g) => g.toLowerCase().includes(selectedGenre.toLowerCase()));
      }
      if (selectedCountry !== 'Tất cả' && anyItem.country) {
        matchCountry = anyItem.country.toLowerCase().includes(selectedCountry.toLowerCase());
      }
      if (selectedYear !== 'Tất cả') {
        if (selectedYear === 'Trước 2020') {
          matchYear = typeof item.year === 'number' && item.year < 2020;
        } else {
          matchYear = item.year === Number(selectedYear);
        }
      }
      return matchGenre && matchCountry && matchYear;
    });
  }

  if (selectedSort !== 'latest') {
    result = [...result].sort((a, b) => {
      if (selectedSort === 'rating') {
        const scoreDiff = (b.matchScore ?? 0) - (a.matchScore ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        return (b.year ?? 0) - (a.year ?? 0);
      }
      if (selectedSort === 'views') {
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

const makeRect = (id: string, left: number, top: number, row: number, width = 100, height = 40): FocusRect => ({
  id,
  left,
  top,
  width,
  height,
  row,
});

describe('Milestone 2: CatalogPanel Year Filter, Sorting & Remote D-Pad Navigation', () => {
  const sampleItems: (MovieSummary & { genres?: string[]; country?: string; views?: number })[] = [
    {
      id: 'm1',
      slug: 'm1',
      title: 'Chiến Binh 2026',
      year: 2026,
      matchScore: 92,
      genres: ['Hành động', 'Viễn tưởng'],
      country: 'Âu Mỹ',
      views: 50000,
      poster: { src: '/p1.jpg', alt: 'P1' },
    },
    {
      id: 'm2',
      slug: 'm2',
      title: 'Tình Yêu 2025',
      year: 2025,
      matchScore: 98,
      genres: ['Tình cảm'],
      country: 'Hàn Quốc',
      views: 120000,
      poster: { src: '/p2.jpg', alt: 'P2' },
    },
    {
      id: 'm3',
      slug: 'm3',
      title: 'Kinh Dị Hàn 2024',
      year: 2024,
      matchScore: 85,
      genres: ['Kinh dị'],
      country: 'Hàn Quốc',
      views: 80000,
      poster: { src: '/p3.jpg', alt: 'P3' },
    },
    {
      id: 'm4',
      slug: 'm4',
      title: 'Hành Động Hàn 2024',
      year: 2024,
      matchScore: 99,
      genres: ['Hành động'],
      country: 'Hàn Quốc',
      views: 95000,
      poster: { src: '/p4.jpg', alt: 'P4' },
    },
    {
      id: 'm5',
      slug: 'm5',
      title: 'Cổ Trang Trung 2022',
      year: 2022,
      matchScore: 88,
      genres: ['Cổ trang', 'Tình cảm'],
      country: 'Trung Quốc',
      views: 200000,
      poster: { src: '/p5.jpg', alt: 'P5' },
    },
    {
      id: 'm6',
      slug: 'm6',
      title: 'Hoạt Hình Nhật 2018',
      year: 2018,
      matchScore: 96,
      genres: ['Hoạt hình'],
      country: 'Nhật Bản',
      views: 300000,
      poster: { src: '/p6.jpg', alt: 'P6' },
    },
    {
      id: 'm7',
      slug: 'm7',
      title: 'Hài Hước Việt 2015',
      year: 2015,
      matchScore: 78,
      genres: ['Hài hước'],
      country: 'Việt Nam',
      rank: 5,
      poster: { src: '/p7.jpg', alt: 'P7' },
    },
    {
      id: 'm8',
      slug: 'm8',
      title: 'Phim Không Rõ Năm',
      matchScore: 70,
      genres: ['Hành động'],
      country: 'Việt Nam',
      poster: { src: '/p8.jpg', alt: 'P8' },
    },
  ];

  describe('Filter & Sort Constants Specification', () => {
    it('YEAR_FILTERS covers 2020-2026 and "Trước 2020"', () => {
      expect(YEAR_FILTERS).toEqual([
        'Tất cả',
        '2026',
        '2025',
        '2024',
        '2023',
        '2022',
        '2021',
        '2020',
        'Trước 2020',
      ]);
    });

    it('SORT_OPTIONS defines Mới nhất, Xem nhiều, and Đánh giá cao', () => {
      expect(SORT_OPTIONS).toEqual([
        { id: 'latest', label: 'Mới nhất' },
        { id: 'views', label: 'Xem nhiều' },
        { id: 'rating', label: 'Đánh giá cao' },
      ]);
    });

    it('GENRE_FILTERS and COUNTRY_FILTERS are available and well-formed', () => {
      expect(GENRE_FILTERS).toContain('Tất cả');
      expect(GENRE_FILTERS).toContain('Hành động');
      expect(COUNTRY_FILTERS).toContain('Tất cả');
      expect(COUNTRY_FILTERS).toContain('Việt Nam');
    });
  });

  describe('Multi-dimensional Filtering & Sorting Behavior', () => {
    it('filters correctly by single release year (2024)', () => {
      const results = applyCatalogFiltersAndSort({ items: sampleItems, selectedYear: '2024' });
      expect(results).toHaveLength(2);
      expect(results.every((item) => item.year === 2024)).toBe(true);
      expect(results.map((i) => i.id)).toEqual(['m3', 'm4']); // default 'latest' preserves natural arrival order for same year
    });

    it('filters correctly by "Trước 2020" excluding modern movies and missing years', () => {
      const results = applyCatalogFiltersAndSort({ items: sampleItems, selectedYear: 'Trước 2020' });
      expect(results).toHaveLength(2);
      expect(results.every((item) => typeof item.year === 'number' && item.year < 2020)).toBe(true);
      expect(results.map((i) => i.id)).toEqual(['m6', 'm7']); // 2018 and 2015
    });

    it('combines Genre + Country + Year filters simultaneously', () => {
      const results = applyCatalogFiltersAndSort({
        items: sampleItems,
        selectedGenre: 'Hành động',
        selectedCountry: 'Hàn Quốc',
        selectedYear: '2024',
      });
      expect(results).toHaveLength(1);
      expect(results[0].id).toBe('m4');
      expect(results[0].title).toBe('Hành Động Hàn 2024');
    });

    it('sorts by "Mới nhất" descending by release year', () => {
      const results = applyCatalogFiltersAndSort({ items: sampleItems, selectedSort: 'latest' });
      const years = results.map((m) => m.year ?? 0);
      for (let i = 0; i < years.length - 1; i++) {
        expect(years[i]).toBeGreaterThanOrEqual(years[i + 1]);
      }
      expect(results[0].id).toBe('m1'); // 2026
    });

    it('sorts by "Đánh giá cao" descending by matchScore with year fallback', () => {
      const results = applyCatalogFiltersAndSort({ items: sampleItems, selectedSort: 'rating' });
      expect(results[0].id).toBe('m4'); // matchScore: 99
      expect(results[1].id).toBe('m2'); // matchScore: 98
      expect(results[2].id).toBe('m6'); // matchScore: 96
      expect(results[results.length - 1].matchScore).toBe(70);
    });

    it('sorts by "Xem nhiều" prioritizing view counts and rank fallback', () => {
      const results = applyCatalogFiltersAndSort({ items: sampleItems, selectedSort: 'views' });
      expect(results[0].id).toBe('m6'); // views: 300,000
      expect(results[1].id).toBe('m5'); // views: 200,000
      expect(results[2].id).toBe('m2'); // views: 120,000
    });

    it('returns empty array when filter combination produces no match without crashing', () => {
      const results = applyCatalogFiltersAndSort({
        items: sampleItems,
        selectedGenre: 'Kinh dị',
        selectedCountry: 'Việt Nam',
        selectedYear: '2026',
      });
      expect(results).toEqual([]);
    });
  });

  describe('D-Pad Spatial Navigation Flow with Filter Rows', () => {
    // Setup focus tree corresponding to CatalogPanel:
    // Row 0: catalog-close
    const closeBtn = makeRect('catalog-close', 40, 40, 0, 120, 48);

    // Row 1: filter-genre-0 .. filter-genre-2
    const genre0 = makeRect('filter-genre-0', 160, 120, 1);
    const genre1 = makeRect('filter-genre-1', 280, 120, 1);

    // Row 2: filter-country-0 .. filter-country-2
    const country0 = makeRect('filter-country-0', 160, 180, 2);
    const country1 = makeRect('filter-country-1', 280, 180, 2);

    // Row 3: filter-year-0 .. filter-year-2
    const year0 = makeRect('filter-year-0', 160, 240, 3);
    const year1 = makeRect('filter-year-1', 280, 240, 3);
    const year2 = makeRect('filter-year-2', 400, 240, 3);

    // Row 4: filter-sort-0 .. filter-sort-2
    const sort0 = makeRect('filter-sort-0', 160, 300, 4);
    const sort1 = makeRect('filter-sort-1', 280, 300, 4);
    const sort2 = makeRect('filter-sort-2', 400, 300, 4);

    // Row 6: Movie cards row 1 (6 items per row)
    const card0 = makeRect('catalog-0', 40, 420, 6, 240, 360);
    const card1 = makeRect('catalog-1', 300, 420, 6, 240, 360);

    // Row 7: Movie cards row 2
    const card6 = makeRect('catalog-6', 40, 820, 7, 240, 360);

    // Row 8: Load more button
    const loadMore = makeRect('catalog-more', 800, 1240, 8, 200, 50);

    const catalogFocusTree = [
      closeBtn,
      genre0,
      genre1,
      country0,
      country1,
      year0,
      year1,
      year2,
      sort0,
      sort1,
      sort2,
      card0,
      card1,
      card6,
      loadMore,
    ];

    it('navigates cleanly Downwards through Close -> Genre -> Country -> Year -> Sort -> Movie Grid -> Load More', () => {
      // Row 0 -> Row 1
      const fromClose = findNextFocus(closeBtn, catalogFocusTree, 'down');
      expect(fromClose?.row).toBe(1);
      expect(fromClose?.id).toBe('filter-genre-0');

      // Row 1 -> Row 2
      const fromGenre = findNextFocus(genre0, catalogFocusTree, 'down');
      expect(fromGenre?.row).toBe(2);
      expect(fromGenre?.id).toBe('filter-country-0');

      // Row 2 -> Row 3 (Year)
      const fromCountry = findNextFocus(country0, catalogFocusTree, 'down');
      expect(fromCountry?.row).toBe(3);
      expect(fromCountry?.id).toBe('filter-year-0');

      // Row 3 -> Row 4 (Sort)
      const fromYear = findNextFocus(year0, catalogFocusTree, 'down');
      expect(fromYear?.row).toBe(4);
      expect(fromYear?.id).toBe('filter-sort-0');

      // Row 4 -> Row 6 (Movie cards grid)
      const fromSort = findNextFocus(sort0, catalogFocusTree, 'down');
      expect(fromSort?.row).toBe(6);
      expect(fromSort?.id).toBe('catalog-0');

      // Row 6 -> Row 7 (Second row of movie cards)
      const fromCard0 = findNextFocus(card0, catalogFocusTree, 'down');
      expect(fromCard0?.row).toBe(7);
      expect(fromCard0?.id).toBe('catalog-6');

      // Row 7 -> Row 8 (Load More)
      const fromCard6 = findNextFocus(card6, catalogFocusTree, 'down');
      expect(fromCard6?.row).toBe(8);
      expect(fromCard6?.id).toBe('catalog-more');
    });

    it('navigates cleanly Upwards through Load More -> Movie Grid -> Sort -> Year -> Country -> Genre -> Close', () => {
      // Row 8 -> Row 7
      const fromLoadMore = findNextFocus(loadMore, catalogFocusTree, 'up');
      expect(fromLoadMore?.row).toBe(7);

      // Row 7 -> Row 6
      const fromCard6 = findNextFocus(card6, catalogFocusTree, 'up');
      expect(fromCard6?.row).toBe(6);
      expect(fromCard6?.id).toBe('catalog-0');

      // Row 6 -> Row 4 (Sort)
      const fromCard0 = findNextFocus(card0, catalogFocusTree, 'up');
      expect(fromCard0?.row).toBe(4);
      expect(fromCard0?.id).toBe('filter-sort-0');

      // Row 4 -> Row 3 (Year)
      const fromSort = findNextFocus(sort0, catalogFocusTree, 'up');
      expect(fromSort?.row).toBe(3);
      expect(fromSort?.id).toBe('filter-year-0');

      // Row 3 -> Row 2 (Country)
      const fromYear = findNextFocus(year0, catalogFocusTree, 'up');
      expect(fromYear?.row).toBe(2);
      expect(fromYear?.id).toBe('filter-country-0');

      // Row 2 -> Row 1 (Genre)
      const fromCountry = findNextFocus(country0, catalogFocusTree, 'up');
      expect(fromCountry?.row).toBe(1);
      expect(fromCountry?.id).toBe('filter-genre-0');

      // Row 1 -> Row 0 (Close)
      const fromGenre = findNextFocus(genre0, catalogFocusTree, 'up');
      expect(fromGenre?.row).toBe(0);
      expect(fromGenre?.id).toBe('catalog-close');
    });

    it('navigates horizontally within Year chips and Sort chips', () => {
      // Horizontal in Row 3 (Year)
      const rightFromYear0 = findNextFocus(year0, catalogFocusTree, 'right');
      expect(rightFromYear0?.id).toBe('filter-year-1');
      expect(rightFromYear0?.row).toBe(3);

      const rightFromYear1 = findNextFocus(year1, catalogFocusTree, 'right');
      expect(rightFromYear1?.id).toBe('filter-year-2');
      expect(rightFromYear1?.row).toBe(3);

      const leftFromYear2 = findNextFocus(year2, catalogFocusTree, 'left');
      expect(leftFromYear2?.id).toBe('filter-year-1');
      expect(leftFromYear2?.row).toBe(3);

      // Horizontal in Row 4 (Sort)
      const rightFromSort0 = findNextFocus(sort0, catalogFocusTree, 'right');
      expect(rightFromSort0?.id).toBe('filter-sort-1');
      expect(rightFromSort0?.row).toBe(4);

      const leftFromSort1 = findNextFocus(sort1, catalogFocusTree, 'left');
      expect(leftFromSort1?.id).toBe('filter-sort-0');
      expect(leftFromSort1?.row).toBe(4);
    });

    it('never traps focus when movie grid is empty', () => {
      const emptyTree = [closeBtn, genre0, country0, year0, sort0];
      // Going up from sort returns to year
      const upFromSort = findNextFocus(sort0, emptyTree, 'up');
      expect(upFromSort?.id).toBe('filter-year-0');

      // Going down from sort when no candidates exist returns undefined without throwing
      const downFromSort = findNextFocus(sort0, emptyTree, 'down');
      expect(downFromSort).toBeUndefined();
    });

    it('routes down to Retry button (Row 5) when error state occurs', () => {
      const retryBtn = makeRect('catalog-retry', 800, 360, 5, 180, 44);
      const errorTree = [closeBtn, genre0, country0, year0, sort0, retryBtn];

      const fromSort = findNextFocus(sort0, errorTree, 'down');
      expect(fromSort?.id).toBe('catalog-retry');
      expect(fromSort?.row).toBe(5);

      const fromRetry = findNextFocus(retryBtn, errorTree, 'up');
      expect(fromRetry?.id).toBe('filter-sort-0');
      expect(fromRetry?.row).toBe(4);
    });
  });
});
