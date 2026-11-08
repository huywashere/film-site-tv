import { useEffect, useMemo, useState } from 'react';
import type { MovieSummary } from '@netphim/tv-contracts';
import { tvClient } from '../data/tv-client';
import { TvDialog } from './tv-dialog';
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
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MovieSummary[]>(initialItems || []);
  const [loading, setLoading] = useState(!initialItems);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);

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
        tvClient
          .getCatalog(kind, effectiveQuery, page, controller.signal)
          .then((result) => {
            if (controller.signal.aborted) return;
            setItems((previous) =>
              page === 1
                ? result.items
                : [...previous, ...result.items.filter((item) => !previous.some((p) => p.id === item.id))],
            );
            setHasMore(result.items.length === 32);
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
  }, [kind, query, page, initialItems]);

  // Lọc cục bộ theo Thể loại và Quốc gia (nếu có thông tin)
  const displayedItems = useMemo(() => {
    if (search || (selectedGenre === 'Tất cả' && selectedCountry === 'Tất cả')) {
      return items;
    }
    return items.filter((item) => {
      let matchGenre = true;
      let matchCountry = true;
      // Nếu MovieSummary có trường tương ứng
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
    <TvDialog title={title} onClose={onClose}>
      {search ? (
        <div className="tv-search-layout">
          {/* Cột trái: Bàn phím ảo On-Screen Keyboard */}
          <div className="tv-search-keyboard-col">
            {/* Giữ thẻ input ẩn/hỗ trợ test E2E */}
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
                {query ? `Kết quả cho "${query}": ${displayedItems.length} phim` : 'Phim thịnh hành'}
              </span>
            </div>

            {loading && <p role="status">Đang tìm phim...</p>}
            {error && <p role="alert">{error}</p>}
            {!loading && !error && !displayedItems.length && (
              <div className="tv-search-empty">
                <p>Không tìm thấy phim phù hợp với từ khóa.</p>
                <small>Thử chọn một trong các gợi ý tìm kiếm bên trái.</small>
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
              <button
                type="button"
                className="secondary-button"
                data-tv-focusable="true"
                data-focus-id="catalog-more"
                data-focus-row={10 + Math.ceil(displayedItems.length / 4) + 1}
                onClick={() => setPage((value) => value + 1)}
              >
                Xem thêm kết quả
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Thanh bộ lọc đa tiêu chí cho mục danh mục thông thường */}
          {!initialItems && (
            <div className="tv-filter-section">
              <div className="tv-filter-row">
                <span className="tv-filter-label">Thể loại:</span>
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
                <span className="tv-filter-label">Quốc gia:</span>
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

          {loading && <p role="status">Đang tải phim...</p>}
          {error && <p role="alert">{error}</p>}
          {!loading && !error && !displayedItems.length && <p>Chưa có phim trong mục này.</p>}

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
            <button
              type="button"
              className="secondary-button"
              data-tv-focusable="true"
              data-focus-id="catalog-more"
              data-focus-row={4 + Math.ceil(displayedItems.length / 6) + 1}
              onClick={() => setPage((value) => value + 1)}
            >
              Xem thêm
            </button>
          )}
        </>
      )}
    </TvDialog>
  );
}
