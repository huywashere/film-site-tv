import { useEffect, useMemo, useState } from 'react';
import type { MovieSummary } from '@netphim/tv-contracts';
import { ArrowLeft, Funnel, Sparkle } from '@phosphor-icons/react';
import { getSmartCatalog } from '../data/direct-movie-provider';
import { tvClient } from '../data/tv-client';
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

export function CatalogPanel({
  kind,
  title,
  search,
  initialItems,
  onClose,
  onSelect,
}: {
  kind: string;
  title: string;
  search?: boolean;
  initialItems?: MovieSummary[];
  onClose: () => void;
  onSelect: (movie: MovieSummary) => void;
}) {
  useTvOverlayTrap(onClose);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MovieSummary[]>(initialItems || []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  // Bộ lọc đa tiêu chí khi không ở chế độ tìm kiếm
  const [selectedGenre, setSelectedGenre] = useState('Tất cả');
  const [selectedCountry, setSelectedCountry] = useState('Tất cả');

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

  // Lọc cục bộ theo Thể loại và Quốc gia (nếu có thông tin)
  const displayedItems = useMemo(() => {
    if (search || (selectedGenre === 'Tất cả' && selectedCountry === 'Tất cả')) {
      return items;
    }
    return items.filter((item) => {
      let matchGenre = true;
      let matchCountry = true;
      const anyItem = item as unknown as { genres?: string[]; country?: string };
      if (selectedGenre !== 'Tất cả' && Array.isArray(anyItem.genres)) {
        matchGenre = anyItem.genres.some((g) => g.toLowerCase().includes(selectedGenre.toLowerCase()));
      }
      if (selectedCountry !== 'Tất cả' && anyItem.country) {
        matchCountry = anyItem.country.toLowerCase().includes(selectedCountry.toLowerCase());
      }
      return matchGenre && matchCountry;
    });
  }, [items, search, selectedGenre, selectedCountry]);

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
            <span className="tv-catalog-ribbon">
              <Sparkle weight="fill" />
              <span>FLEXPHIM COLLECTION</span>
            </span>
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
                  {query ? `Kết quả cho "${query}": ${displayedItems.length} phim` : 'Phim thịnh hành đề xuất'}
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

              <div className="tv-catalog-grid tv-search-grid">
                {displayedItems.map((movie, index) => (
                  <MovieCard
                    key={movie.id}
                    movie={movie}
                    focusId={`catalog-${index}`}
                    focusRow={10 + Math.floor(index / 4)}
                    onSelect={onSelect}
                  />
                ))}
              </div>

              {hasMore && !loading && (
                <div className="tv-catalog-more-wrap">
                  <button
                    type="button"
                    className="secondary-button tv-btn-load-more"
                    data-tv-focusable="true"
                    data-focus-id="catalog-more"
                    data-focus-row={10 + Math.ceil(displayedItems.length / 4) + 1}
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
                <p>Chưa có phim nào trong mục này.</p>
              </div>
            )}

            <div className="tv-catalog-grid">
              {displayedItems.map((movie, index) => (
                <MovieCard
                  key={movie.id}
                  movie={movie}
                  focusId={`catalog-${index}`}
                  focusRow={4 + Math.floor(index / 6)}
                  onSelect={onSelect}
                />
              ))}
            </div>

            {hasMore && !loading && (
              <div className="tv-catalog-more-wrap">
                <button
                  type="button"
                  className="secondary-button tv-btn-load-more"
                  data-tv-focusable="true"
                  data-focus-id="catalog-more"
                  data-focus-row={4 + Math.ceil(displayedItems.length / 6) + 1}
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
