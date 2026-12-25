import { useEffect, useMemo, useState } from 'react';
import type { MovieSummary } from '@netphim/tv-contracts';
import { ArrowLeft, ArrowsDownUp, CalendarBlank, Funnel, Trash } from '@phosphor-icons/react';
import { getSmartCatalog } from '../data/direct-movie-provider';
import { uniqueMovies } from '../data/unique-movies';
import { useTvOverlayTrap } from '../hooks/use-tv-overlay-trap';
import { MovieCard } from './movie-card';
import { OnScreenKeyboard } from './on-screen-keyboard';

const GENRE_FILTERS = [
  'Tất cả',
  'Hành động',
  'Tình cảm',
  'Hoạt hình',
  'Kinh dị',
  'Cổ trang',
  'Viễn tưởng',
  'Hài hước',
];

const COUNTRY_FILTERS = [
  'Tất cả',
  'Hàn Quốc',
  'Trung Quốc',
  'Âu Mỹ',
  'Nhật Bản',
  'Thái Lan',
  'Việt Nam',
];

const YEAR_FILTERS = [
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

type SortOption = 'latest' | 'views' | 'rating';

// Keep in step with .tv-search-grid's columns (web-match.css).
const SEARCH_COLUMNS = 5;

const SORT_OPTIONS: { id: SortOption; label: string }[] = [
  { id: 'latest', label: 'Mới nhất' },
  { id: 'views', label: 'Xem nhiều' },
  { id: 'rating', label: 'Đánh giá cao' },
];

export function CatalogPanel({
  kind,
  title,
  search,
  initialQuery,
  initialItems,
  onClose,
  onSelect,
  onRemove,
}: {
  kind: string;
  title: string;
  search?: boolean;
  initialQuery?: string;
  initialItems?: MovieSummary[];
  onClose: () => void;
  onSelect: (movie: MovieSummary) => void;
  onRemove?: (movieId: string) => void;
}) {
  useTvOverlayTrap(onClose);
  const [query, setQuery] = useState(initialQuery || '');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MovieSummary[]>(initialItems || []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Bộ lọc đa tiêu chí khi không ở chế độ tìm kiếm
  const [selectedGenre, setSelectedGenre] = useState('Tất cả');
  const [selectedCountry, setSelectedCountry] = useState('Tất cả');
  const [selectedYear, setSelectedYear] = useState('Tất cả');
  const [selectedSort, setSelectedSort] = useState<SortOption>('latest');

  useEffect(() => {
    if (initialItems) return;
    const controller = new AbortController();
    const effectiveQuery = query.trim();
    const timer = window.setTimeout(
      () => {
        setLoading(true);
        setError('');
        getSmartCatalog(kind, effectiveQuery, page, controller.signal)
          .then((result) => {
            if (controller.signal.aborted) return;
            setItems((previous) =>
              page === 1
                ? result.items
                : [...previous, ...result.items.filter((item) => !previous.some((p) => p.id === item.id))],
            );
            setHasMore(result.hasMore);
          })
          .catch(() => {
            if (!controller.signal.aborted) {
              setError('Không tải được danh sách. Thử lại hoặc chọn mục khác.');
            }
          })
          .finally(() => {
            if (!controller.signal.aborted) setLoading(false);
          });
      },
      effectiveQuery ? 350 : 0,
    );
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [kind, query, page, initialItems, retryKey]);

  // Lọc và sắp xếp cục bộ theo Thể loại, Quốc gia, Năm phát hành và Tiêu chí sắp xếp
  const displayedItems = useMemo(() => {
    const unique = uniqueMovies(items);
    if (search) {
      return unique;
    }

    let result = unique;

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
  }, [items, search, selectedGenre, selectedCountry, selectedYear, selectedSort]);

  return (
    <div
      className="tv-fullscreen-overlay tv-catalog-showcase"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-tv-focus-scope="true"
    >
      <div className="tv-catalog-ambient-glow" />

      <div className="tv-catalog-container">
        {/* Top Header */}
        <header className="tv-catalog-header">
          <button
            type="button"
            className="secondary-button tv-btn-back"
            data-tv-focusable="true"
            data-focus-id="catalog-close"
            data-focus-row="0"
            onClick={onClose}
          >
            <ArrowLeft weight="bold" />
            <span>Quay lại</span>
          </button>

          <div className="tv-catalog-title-wrap">
            <h1 className="tv-catalog-title">{title}</h1>
          </div>
        </header>

        {search ? (
          <div className="tv-search-layout">
            {/* Cột trái: Bàn phím ảo On-Screen Keyboard */}
            <div className="tv-search-keyboard-col">
              <input
                autoComplete="off"
                className="tv-search-sr-only"
                aria-label="Tìm phim"
                placeholder="Tìm phim, diễn viên..."
                data-focus-id="search-query"
                data-tv-focusable="true"
                data-tv-focus-default="true"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
              />
              <OnScreenKeyboard
                value={query}
                onChange={(val) => {
                  setQuery(val);
                  setPage(1);
                }}
                onSubmit={() => setPage(1)}
                focusRowOffset={1}
              />
            </div>

            {/* Cột phải: Lưới kết quả tìm kiếm */}
            <div className="tv-search-results-col">
              <div className="tv-search-results-header">
                <span className="tv-search-count">
                  {query ? (
                    <>
                      Kết quả cho <strong>“{query}”</strong>
                      {!loading && <span className="tv-search-count__n">{displayedItems.length} phim</span>}
                    </>
                  ) : (
                    'Gợi ý cho bạn'
                  )}
                </span>
              </div>

              {loading && (
                <div className="tv-browse-state-loading">
                  <div className="tv-spinner" />
                  <p role="status">Đang tìm phim...</p>
                </div>
              )}
              {error && (
              <div className="tv-browse-state-error-wrap" style={{ textAlign: 'center', margin: '24px 0' }}>
                <p className="tv-browse-state-error" role="alert" style={{ color: '#ef4444', marginBottom: '12px' }}>{error}</p>
                <button
                  type="button"
                  className="secondary-button"
                  data-tv-focusable="true"
                  data-focus-id="catalog-retry"
                  data-focus-row={3}
                  onClick={() => setRetryKey((k) => k + 1)}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Thử lại kết nối
                </button>
              </div>
            )}
              {!loading && !error && !displayedItems.length && (
                <div className="tv-search-empty">
                  <p>Không tìm thấy phim phù hợp với từ khóa.</p>
                  <small>Thử chọn một trong các gợi ý tìm kiếm nhanh bên trái.</small>
                </div>
              )}

              {/* While a new search loads, hide the previous list instead of
                  showing it under the new query. */}
              <div className="tv-catalog-grid tv-search-grid">
                {(loading && page === 1 ? [] : displayedItems).map((movie, index) => (
                  <div key={movie.id} className={`tv-catalog-card-wrap${onRemove ? ' tv-catalog-card-wrap--removable' : ''}`}>
                    <MovieCard
                      movie={movie}
                      focusId={`catalog-${index}`}
                      focusRow={10 + Math.floor(index / SEARCH_COLUMNS)}
                      onSelect={onSelect}
                    />
                    {onRemove && (
                      <button
                        type="button"
                        className="tv-catalog-remove-btn"
                        data-tv-focusable="true"
                        data-focus-id={`catalog-remove-${index}`}
                        data-focus-row={10 + Math.floor(index / SEARCH_COLUMNS)}
                        aria-label={`Xóa ${movie.title}`}
                        onClick={() => onRemove(movie.id)}
                      >
                        <Trash weight="bold" size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {hasMore && !loading && (
                <div className="tv-catalog-more-wrap">
                  <button
                    type="button"
                    className="secondary-button tv-btn-load-more"
                    data-tv-focusable="true"
                    data-focus-id="catalog-more"
                    data-focus-row={10 + Math.ceil(displayedItems.length / SEARCH_COLUMNS) + 1}
                    onClick={() => setPage((value) => value + 1)}
                  >
                    Xem thêm kết quả
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="tv-browse-body">
            {/* Thanh bộ lọc đa tiêu chí cho mục danh mục thông thường */}
            {!initialItems && (
              <div className="tv-filter-section">
                <div className="tv-filter-row">
                  <div className="tv-filter-label-wrap">
                    <Funnel size={16} weight="bold" />
                    <span className="tv-filter-label">Thể loại:</span>
                  </div>
                  <div className="tv-filter-chips">
                    {GENRE_FILTERS.map((genre, idx) => (
                      <button
                        key={genre}
                        type="button"
                        className={`tv-filter-chip ${selectedGenre === genre ? 'is-active' : ''}`}
                        data-tv-focusable="true"
                        data-focus-id={`filter-genre-${idx}`}
                        data-focus-row={1}
                        onClick={() => setSelectedGenre(genre)}
                      >
                        {genre}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tv-filter-row">
                  <div className="tv-filter-label-wrap">
                    <span className="tv-filter-label">Quốc gia:</span>
                  </div>
                  <div className="tv-filter-chips">
                    {COUNTRY_FILTERS.map((country, idx) => (
                      <button
                        key={country}
                        type="button"
                        className={`tv-filter-chip ${selectedCountry === country ? 'is-active' : ''}`}
                        data-tv-focusable="true"
                        data-focus-id={`filter-country-${idx}`}
                        data-focus-row={2}
                        onClick={() => setSelectedCountry(country)}
                      >
                        {country}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tv-filter-row">
                  <div className="tv-filter-label-wrap">
                    <CalendarBlank size={16} weight="bold" />
                    <span className="tv-filter-label">Năm:</span>
                  </div>
                  <div className="tv-filter-chips">
                    {YEAR_FILTERS.map((year, idx) => (
                      <button
                        key={year}
                        type="button"
                        className={`tv-filter-chip ${selectedYear === year ? 'is-active' : ''}`}
                        data-tv-focusable="true"
                        data-focus-id={`filter-year-${idx}`}
                        data-focus-row={3}
                        onClick={() => setSelectedYear(year)}
                      >
                        {year}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="tv-filter-row">
                  <div className="tv-filter-label-wrap">
                    <ArrowsDownUp size={16} weight="bold" />
                    <span className="tv-filter-label">Sắp xếp:</span>
                  </div>
                  <div className="tv-filter-chips">
                    {SORT_OPTIONS.map((sort, idx) => (
                      <button
                        key={sort.id}
                        type="button"
                        className={`tv-filter-chip ${selectedSort === sort.id ? 'is-active' : ''}`}
                        data-tv-focusable="true"
                        data-focus-id={`filter-sort-${idx}`}
                        data-focus-row={4}
                        onClick={() => setSelectedSort(sort.id)}
                      >
                        {sort.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {loading && (
              <div className="tv-browse-state-loading">
                <div className="tv-spinner" />
                <p role="status">Đang tải danh mục phim...</p>
              </div>
            )}
            {error && (
              <div className="tv-browse-state-error-wrap" style={{ textAlign: 'center', margin: '24px 0' }}>
                <p className="tv-browse-state-error" role="alert" style={{ color: '#ef4444', marginBottom: '12px' }}>{error}</p>
                <button
                  type="button"
                  className="secondary-button"
                  data-tv-focusable="true"
                  data-focus-id="catalog-retry"
                  data-focus-row={5}
                  onClick={() => setRetryKey((k) => k + 1)}
                  style={{ padding: '10px 24px', borderRadius: '8px' }}
                >
                  Thử lại kết nối
                </button>
              </div>
            )}
            {!loading && !error && !displayedItems.length && (
              <div className="tv-search-empty">
                <p>Chưa có phim nào trong mục này.</p>
              </div>
            )}

            <div className="tv-catalog-grid">
              {displayedItems.map((movie, index) => (
                <div key={movie.id} className={`tv-catalog-card-wrap${onRemove ? ' tv-catalog-card-wrap--removable' : ''}`}>
                  <MovieCard
                    movie={movie}
                    focusId={`catalog-${index}`}
                    focusRow={6 + Math.floor(index / 6)}
                    onSelect={onSelect}
                  />
                  {onRemove && (
                    <button
                      type="button"
                      className="tv-catalog-remove-btn"
                      data-tv-focusable="true"
                      data-focus-id={`catalog-remove-${index}`}
                      data-focus-row={6 + Math.floor(index / 6)}
                      aria-label={`Xóa ${movie.title}`}
                      onClick={() => onRemove(movie.id)}
                    >
                      <Trash weight="bold" size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {hasMore && !loading && (
              <div className="tv-catalog-more-wrap">
                <button
                  type="button"
                  className="secondary-button tv-btn-load-more"
                  data-tv-focusable="true"
                  data-focus-id="catalog-more"
                  data-focus-row={6 + Math.ceil(displayedItems.length / 6) + 1}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Tải thêm phim
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
