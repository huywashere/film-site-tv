/**
 * TMDB (The Movie Database) Artwork & Metadata Service for FlexPhim TV
 * Tự động nâng cấp ảnh Poster và Backdrop từ chuẩn nén của web phim sang chuẩn
 * 4K / Full HD siêu nét chuẩn Apple TV & Netflix trên màn hình TV lớn.
 */

const TMDB_API_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_TMDB_API_KEY) ||
  'f85dbd29011db19e75f5d29028fd096d';

// Dùng api.tmdb.org qua Cloudflare Edge thay vì api.themoviedb.org để tránh bị các nhà mạng VN chặn DNS
const TMDB_BASE_URL = 'https://api.tmdb.org/3';
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

export interface TmdbArtworkResult {
  backdropUrl?: string;
  posterUrl?: string;
  voteAverage?: number;
  overview?: string;
}

const memoryCache = new Map<string, TmdbArtworkResult>();

export function getTmdbBackdropUrl(path?: string, size: 'w780' | 'w1280' | 'original' = 'w1280'): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${clean}`;
}

export function getTmdbPosterUrl(path?: string, size: 'w342' | 'w500' | 'w780' | 'original' = 'w500'): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${clean}`;
}

export function getTmdbProfileUrl(path?: string, size: 'w185' | 'h632' | 'original' = 'w185'): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${TMDB_IMAGE_BASE}/${size}${clean}`;
}

export interface TmdbPersonCredit {
  id?: number;
  name: string;
  role: 'actor' | 'director';
  character?: string;
  avatarUrl?: string;
}

const creditsMemoryCache = new Map<string, TmdbPersonCredit[]>();

/**
 * Lấy thông tin dàn diễn viên & đạo diễn kèm ảnh đại diện từ TMDB
 */
export async function fetchTmdbCredits(options: {
  title: string;
  originalTitle?: string;
  year?: number;
  tmdbId?: string | number;
  tmdbType?: 'movie' | 'tv';
}): Promise<TmdbPersonCredit[]> {
  const cacheKey = `credits_${options.tmdbId || ''}_${options.originalTitle || options.title}_${options.year || ''}`;
  if (creditsMemoryCache.has(cacheKey)) {
    return creditsMemoryCache.get(cacheKey)!;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500);

  try {
    let tmdbId = options.tmdbId;
    let type = options.tmdbType === 'tv' ? 'tv' : 'movie';

    if (!tmdbId) {
      const query = options.originalTitle?.trim() || options.title.trim();
      const cleanQuery = encodeURIComponent(query);
      const searchRes = await fetch(
        `${TMDB_BASE_URL}/search/multi?api_key=${TMDB_API_KEY}&query=${cleanQuery}&language=vi-VN`,
        { signal: controller.signal, headers: { Accept: 'application/json' } },
      );
      if (searchRes.ok) {
        const sData = await searchRes.json();
        const mediaResults = ((sData.results || []) as Array<{
          id?: number;
          media_type?: string;
          release_date?: string;
          first_air_date?: string;
        }>).filter(
          (item) => item.media_type === 'movie' || item.media_type === 'tv',
        );
        let match = mediaResults[0];
        if (options.year) {
          const yearMatch = mediaResults.find((item) => {
            const date = item.release_date || item.first_air_date || '';
            return date.startsWith(String(options.year));
          });
          if (yearMatch) match = yearMatch;
        }
        if (match) {
          tmdbId = match.id;
          type = match.media_type === 'tv' ? 'tv' : 'movie';
        }
      }
    }

    if (!tmdbId) return [];

    const creditsRes = await fetch(
      `${TMDB_BASE_URL}/${type}/${tmdbId}/credits?api_key=${TMDB_API_KEY}&language=vi-VN`,
      { signal: controller.signal, headers: { Accept: 'application/json' } },
    );
    if (!creditsRes.ok) return [];
    const cData = await creditsRes.json();

    const results: TmdbPersonCredit[] = [];

    // Directors
    if (Array.isArray(cData.crew)) {
      const crewList = cData.crew as Array<{ id?: number; name: string; job?: string; profile_path?: string }>;
      const directors = crewList.filter((p) => p.job === 'Director');
      for (const d of directors) {
        if (!results.some((r) => r.name.toLowerCase() === d.name.toLowerCase())) {
          results.push({
            id: d.id,
            name: d.name,
            role: 'director',
            character: 'Đạo diễn',
            avatarUrl: d.profile_path ? getTmdbProfileUrl(d.profile_path, 'w185') : undefined,
          });
        }
      }
    }

    // Cast members
    if (Array.isArray(cData.cast)) {
      const castList = (cData.cast as Array<{ id?: number; name: string; character?: string; profile_path?: string }>).slice(0, 16);
      for (const c of castList) {
        if (!results.some((r) => r.name.toLowerCase() === c.name.toLowerCase())) {
          results.push({
            id: c.id,
            name: c.name,
            role: 'actor',
            character: c.character,
            avatarUrl: c.profile_path ? getTmdbProfileUrl(c.profile_path, 'w185') : undefined,
          });
        }
      }
    }

    creditsMemoryCache.set(cacheKey, results);
    return results;
  } catch {
    return [];
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Tìm kiếm hoặc truy vấn metadata chất lượng cao từ TMDB
 */
export async function fetchTmdbArtwork(options: {
  title: string;
  originalTitle?: string;
  year?: number;
  tmdbId?: string | number;
  tmdbType?: 'movie' | 'tv';
}): Promise<TmdbArtworkResult | null> {
  const cacheKey = `${options.tmdbId || ''}_${options.originalTitle || options.title}_${options.year || ''}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!;
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 2500); // Timeout ngắn 2.5s không làm trễ giao diện TV

  try {
    let endpoint = '';

    // 1. Nếu đã có TMDB ID trực tiếp từ nguồn phim
    if (options.tmdbId) {
      const type = options.tmdbType === 'tv' ? 'tv' : 'movie';
      endpoint = `${TMDB_BASE_URL}/${type}/${options.tmdbId}?api_key=${TMDB_API_KEY}&language=vi-VN`;
    } else {
      // 2. Tìm kiếm theo tên gốc hoặc tên tiếng Việt
      const query = options.originalTitle?.trim() || options.title.trim();
      const cleanQuery = encodeURIComponent(query);
      endpoint = `${TMDB_BASE_URL}/search/multi?api_key=${TMDB_API_KEY}&query=${cleanQuery}&language=vi-VN`;
    }

    const res = await fetch(endpoint, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) return null;
    const data = await res.json();

    let target: any = null;
    if (options.tmdbId) {
      target = data;
    } else if (Array.isArray(data.results) && data.results.length > 0) {
      // Chỉ lấy kết quả phim (movie hoặc tv), bỏ qua người nổi tiếng (person)
      const mediaResults = data.results.filter(
        (item: any) =>
          item.media_type === 'movie' ||
          item.media_type === 'tv' ||
          (!item.media_type && (item.poster_path || item.backdrop_path)),
      );
      if (options.year) {
        target = mediaResults.find((item: any) => {
          const date = item.release_date || item.first_air_date || '';
          return date.startsWith(String(options.year));
        });
      }
      if (!target) target = mediaResults[0] || data.results[0];
    }

    if (!target) return null;

    const result: TmdbArtworkResult = {};
    if (target.backdrop_path) {
      result.backdropUrl = getTmdbBackdropUrl(target.backdrop_path, 'w1280');
    }
    if (target.poster_path) {
      result.posterUrl = getTmdbPosterUrl(target.poster_path, 'w500');
    }
    if (typeof target.vote_average === 'number' && target.vote_average > 0) {
      result.voteAverage = Math.round(target.vote_average * 10);
    }
    if (target.overview) {
      result.overview = target.overview;
    }

    memoryCache.set(cacheKey, result);
    return result;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}
