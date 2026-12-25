import type { HeroFeature, HomeSection, MovieSummary, PersonCredit, TvDetail, TvHomePayload, TvServer, TvServerEpisode, TvSource } from '@netphim/tv-contracts';
import { TvApiError } from '@netphim/tv-api-client';
import { tvClient } from './tv-client';
import { isDirectServer } from './server-groups';
import { fetchTmdbArtwork, fetchTmdbCredits, type TmdbPersonCredit } from './tmdb-service';

// Packaged apps (Android file://, Samsung/LG app URLs) always talk to the API.
const isPackagedApp = !/^https?:$/.test(window.location.protocol);
let isBackendKnownOffline = !import.meta.env.VITE_API_BASE_URL && !isPackagedApp;
let lastProbeTime = 0;
const PROBE_INTERVAL_MS = 30_000;

function normalizeCdnUrl(url?: string, cdn = 'https://phimimg.com'): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const cleanBase = cdn.replace(/\/$/, '');
  const cleanPath = url.replace(/^\//, '');
  return `${cleanBase}/${cleanPath}`;
}

export function normalizeKkMovie(item: any, cdn = 'https://phimimg.com'): MovieSummary {
  const title = item.name || item.title || 'Phim';
  const slug = item.slug || item._id || String(Date.now());
  const posterSrc = normalizeCdnUrl(item.poster_url || item.thumb_url, cdn);
  const backdropSrc = normalizeCdnUrl(item.thumb_url || item.poster_url, cdn);

  const genres: string[] = Array.isArray(item.category)
    ? item.category.map((c: any) => (typeof c === 'string' ? c : c.name)).filter(Boolean)
    : [];

  const country: string | undefined = Array.isArray(item.country) && item.country[0]
    ? (typeof item.country[0] === 'string' ? item.country[0] : item.country[0].name)
    : undefined;

  const tmdbId = item.tmdb?.id;
  const tmdbType = item.tmdb?.type;
  const tmdbVote = typeof item.tmdb?.vote_average === 'number' && item.tmdb.vote_average > 0
    ? item.tmdb.vote_average
    : undefined;

  return {
    id: item._id || slug,
    slug,
    title,
    originalTitle: item.origin_name || item.original_name,
    year: Number(item.year) || undefined,
    quality: item.quality || 'FHD',
    poster: {
      src: posterSrc,
      alt: title,
    },
    backdrop: backdropSrc
      ? {
          src: backdropSrc,
          alt: title,
        }
      : undefined,
    matchScore: tmdbVote ? Math.round(tmdbVote * 10) : 98,
    ...(tmdbVote ? { rating: tmdbVote } : {}),
    ...(genres.length ? { genres } : {}),
    ...(country ? { country } : {}),
    ...(tmdbId ? { tmdb: { id: tmdbId, type: tmdbType } } : {}),
  } as MovieSummary;
}

export function normalizeNguonCMovie(item: any): MovieSummary {
  const title = item.name || 'Phim';
  const slug = item.slug || String(Date.now());
  const posterSrc = item.poster_url_webp || item.poster_url || item.thumb_url_webp || item.thumb_url || '';
  const backdropSrc = item.thumb_url_webp || item.thumb_url || item.poster_url_webp || item.poster_url || '';

  const genres: string[] = Array.isArray(item.category)
    ? item.category.map((c: any) => (typeof c === 'string' ? c : c.name)).filter(Boolean)
    : [];

  const tmdbId = item.tmdb?.id;
  const tmdbType = item.tmdb?.type;
  const tmdbVote = typeof item.tmdb?.vote_average === 'number' && item.tmdb.vote_average > 0
    ? item.tmdb.vote_average
    : typeof item.vote_average === 'number' && item.vote_average > 0
      ? item.vote_average
      : undefined;

  return {
    id: slug,
    slug,
    title,
    originalTitle: item.original_name,
    year: Number(item.year) || undefined,
    quality: item.quality || 'HD',
    poster: {
      src: posterSrc,
      alt: title,
    },
    backdrop: backdropSrc
      ? {
          src: backdropSrc,
          alt: title,
        }
      : undefined,
    matchScore: tmdbVote ? Math.round(tmdbVote * 10) : 95,
    ...(tmdbVote ? { rating: tmdbVote } : {}),
    ...(genres.length ? { genres } : {}),
    ...(tmdbId ? { tmdb: { id: tmdbId, type: tmdbType } } : {}),
  } as MovieSummary;
}

export function toGenreSlug(genre: string): string {
  if (!genre) return 'hanh-dong';
  const normalized = genre.toLowerCase().trim();
  const map: Record<string, string> = {
    'hành động': 'hanh-dong',
    'hanh dong': 'hanh-dong',
    'viễn tưởng': 'vien-tuong',
    'khoa học viễn tưởng': 'vien-tuong',
    'chiến tranh': 'chien-tranh',
    'hình sự': 'hinh-su',
    'phiêu lưu': 'phieu-luu',
    'hài hước': 'hai-huoc',
    'võ thuật': 'vo-thuat',
    'kinh dị': 'kinh-di',
    'tình cảm': 'tinh-cam',
    'tâm lý': 'tam-ly',
    'tài liệu': 'tai-lieu',
    'thần thoại': 'than-thoai',
    'gia đình': 'gia-dinh',
    'hoạt hình': 'hoat-hinh',
    'cổ trang': 'co-trang',
    'âm nhạc': 'am-nhac',
    'thể thao': 'the-thao',
    'học đường': 'hoc-duong',
    'bí ẩn': 'bi-an',
    'chính kịch': 'chinh-kich',
    'khoa học': 'khoa-hoc',
    'kinh điển': 'kinh-dien',
  };
  if (map[normalized]) return map[normalized];
  return (
    normalized
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'hanh-dong'
  );
}

export function sanitizePersonList(raw: unknown): string[] {
  if (!raw) return [];
  let list: string[] = [];
  if (Array.isArray(raw)) {
    list = raw
      .map((item) => (typeof item === 'string' ? item : (item as { name?: string })?.name || ''))
      .filter(Boolean);
  } else if (typeof raw === 'string') {
    list = raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  }
  const invalidValues = new Set([
    'đang cập nhật',
    'dang cap nhat',
    'n/a',
    'updating',
    'none',
    'chưa rõ',
    'không rõ',
    'updating...',
  ]);
  return list
    .map((s) => s.trim())
    .filter((s) => s.length > 1 && !invalidValues.has(s.toLowerCase()));
}

export function buildPersonCredits(
  directors: string[],
  actors: string[],
  tmdbCredits?: TmdbPersonCredit[],
): PersonCredit[] {
  const credits: PersonCredit[] = [];
  const seen = new Set<string>();

  // 1. Thêm Đạo diễn
  for (const d of directors) {
    const key = d.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      const tmdbMatch = tmdbCredits?.find((t) => t.role === 'director' && t.name.toLowerCase() === key);
      credits.push({
        id: tmdbMatch?.id,
        name: d,
        role: 'director',
        character: 'Đạo diễn',
        avatarUrl: tmdbMatch?.avatarUrl,
      });
    }
  }

  // 2. Thêm Diễn viên
  for (const a of actors) {
    const key = a.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      const tmdbMatch = tmdbCredits?.find((t) => t.role === 'actor' && t.name.toLowerCase() === key);
      credits.push({
        id: tmdbMatch?.id,
        name: a,
        role: 'actor',
        character: tmdbMatch?.character,
        avatarUrl: tmdbMatch?.avatarUrl,
      });
    }
  }

  // 3. Bổ sung từ TMDB nếu danh sách nguồn thiếu diễn viên/đạo diễn
  if (tmdbCredits && tmdbCredits.length > 0) {
    for (const t of tmdbCredits) {
      const key = t.name.toLowerCase();
      if (!seen.has(key) && credits.length < 16) {
        seen.add(key);
        credits.push({
          id: t.id,
          name: t.name,
          role: t.role,
          character: t.character,
          avatarUrl: t.avatarUrl,
        });
      }
    }
  }

  return credits;
}

class DirectMovieProvider {
  async getCatalog(
    kind = 'latest',
    query = '',
    page = 1,
    signal?: AbortSignal,
  ): Promise<{ items: MovieSummary[]; page: number; hasMore: boolean }> {
    const cleanQuery = query.trim();

    // 1. Trường hợp Tìm kiếm theo từ khóa
    if (cleanQuery) {
      // Ưu tiên 1: KKPhim Search
      try {
        const res = await fetch(
          `https://phimapi.com/v1/api/tim-kiem?keyword=${encodeURIComponent(cleanQuery)}&page=${page}&limit=32`,
          { signal, headers: { Accept: 'application/json' } },
        );
        if (res.ok) {
          const json = await res.json();
          const cdn = json.data?.APP_DOMAIN_CDN_IMAGE || 'https://phimimg.com';
          const rawItems = json.data?.items || [];
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const items = rawItems.map((it: any) => normalizeKkMovie(it, cdn));
            return { items, page, hasMore: items.length >= 24 };
          }
        }
      } catch {
        // Fallback sang NguonC
      }

      // Dự phòng: NguonC Search
      try {
        const nRes = await fetch(
          `https://phim.nguonc.com/api/films/search?keyword=${encodeURIComponent(cleanQuery)}&page=${page}`,
          { signal, headers: { Accept: 'application/json' } },
        );
        if (nRes.ok) {
          const nJson = await nRes.json();
          const rawItems = nJson.items || [];
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const items = rawItems.map((it: any) => normalizeNguonCMovie(it));
            return { items, page, hasMore: items.length >= 10 };
          }
        }
      } catch {
        // Không tìm thấy
      }

      return { items: [], page, hasMore: false };
    }

    // 2. Trường hợp duyệt theo Tab / Thể loại
    let kkPath: string;
    let nguoncCategory: string;

    switch (kind) {
      case 'anime':
        kkPath = `/v1/api/danh-sach/hoat-hinh?page=${page}&limit=32`;
        nguoncCategory = 'hoat-hinh';
        break;
      case 'series':
        kkPath = `/v1/api/danh-sach/phim-bo?page=${page}&limit=32`;
        nguoncCategory = 'phim-bo';
        break;
      case 'single':
        kkPath = `/v1/api/danh-sach/phim-le?page=${page}&limit=32`;
        nguoncCategory = 'phim-le';
        break;
      case 'theatrical':
        kkPath = `/v1/api/danh-sach/phim-chieu-rap?page=${page}&limit=32`;
        nguoncCategory = 'phim-chieu-rap';
        break;
      case 'tvshows':
        kkPath = `/v1/api/danh-sach/tv-shows?page=${page}&limit=32`;
        nguoncCategory = 'tv-shows';
        break;
      case 'latest':
      default:
        kkPath = `/danh-sach/phim-moi-cap-nhat?page=${page}`;
        nguoncCategory = 'phim-moi-cap-nhat';
        break;
    }

    // Thử KKPhim trước
    try {
      const res = await fetch(`https://phimapi.com${kkPath}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        const cdn = json.data?.APP_DOMAIN_CDN_IMAGE || 'https://phimimg.com';
        const rawItems = json.data?.items || json.items || [];
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          const items = rawItems.map((it: any) => normalizeKkMovie(it, cdn));
          return { items, page, hasMore: items.length >= 20 };
        }
      }
    } catch {
      // Chuyển sang NguonC
    }

    // Dự phòng NguonC
    if (nguoncCategory) {
      try {
        const path =
          nguoncCategory === 'phim-moi-cap-nhat'
            ? `https://phim.nguonc.com/api/films/phim-moi-cap-nhat?page=${page}`
            : `https://phim.nguonc.com/api/films/danh-sach/${nguoncCategory}?page=${page}`;
        const nRes = await fetch(path, {
          signal,
          headers: { Accept: 'application/json' },
        });
        if (nRes.ok) {
          const nJson = await nRes.json();
          const rawItems = nJson.items || [];
          if (Array.isArray(rawItems) && rawItems.length > 0) {
            const items = rawItems.map((it: any) => normalizeNguonCMovie(it));
            return { items, page, hasMore: items.length >= 10 };
          }
        }
      } catch {
        // NguonC cũng lỗi
      }
    }

    throw new Error('Không thể tải danh sách phim từ các nguồn cung cấp.');
  }

  async getDetail(slug: string, signal?: AbortSignal): Promise<TvDetail> {
    const cleanSlug = encodeURIComponent(slug.trim());
    let detail: TvDetail | null = null;
    let rawActors: string[] = [];
    let rawDirectors: string[] = [];

    // 1. Thử KKPhim Detail
    try {
      const res = await fetch(`https://phimapi.com/phim/${cleanSlug}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.status && json.movie) {
          const m = json.movie;
          rawActors = sanitizePersonList(m.actor);
          rawDirectors = sanitizePersonList(m.director);
          const cdn = 'https://phimimg.com';
          const title = m.name || 'Phim';
          const posterSrc = normalizeCdnUrl(m.poster_url || m.thumb_url, cdn);
          const backdropSrc = normalizeCdnUrl(m.thumb_url || m.poster_url, cdn);
          const cleanContent = (m.content || '').replace(/<[^>]*>?/gm, '').trim();

          const servers: TvServer[] = (json.episodes || [])
            .map((srv: any, sIdx: number) => {
              const srvName = srv.server_name || `Nguồn #${sIdx + 1}`;
              const srvId = `kkphim-${srvName.toLowerCase().replace(/[^a-z0-9]/g, '-') || String(sIdx + 1)}`;
              const episodes: TvServerEpisode[] = (srv.server_data || [])
                .map((ep: any, eIdx: number) => {
                  const epKey = ep.slug || `tap-${eIdx + 1}`;
                  const epTitle = ep.name || `Tập ${eIdx + 1}`;
                  const sources: TvSource[] = [];
                  if (ep.link_m3u8) {
                    sources.push({
                      id: `${slug}-${epKey}-hls`,
                      kind: 'hls',
                      url: ep.link_m3u8,
                    });
                  }
                  if (ep.link_embed) {
                    sources.push({
                      id: `${slug}-${epKey}-embed`,
                      kind: 'embed',
                      url: ep.link_embed,
                    });
                  }
                  return {
                    id: `${slug}-${epKey}`,
                    key: epKey,
                    title: epTitle,
                    sources,
                    subtitles: [],
                  };
                })
                .filter((ep: TvServerEpisode) => ep.sources.length > 0);

              return {
                id: srvId,
                provider: 'kkphim',
                label: srvName,
                episodes,
              };
            })
            .filter((s: TvServer) => s.episodes.length > 0);

          if (servers.length > 0) {
            detail = {
              id: m._id || m.slug || slug,
              slug: m.slug || slug,
              title,
              originalTitle: m.origin_name,
              description: cleanContent || 'Thưởng thức phim chất lượng cao trên FlexPhim TV.',
              year: Number(m.year) || undefined,
              quality: m.quality || 'FHD',
              durationLabel: m.time || m.episode_current || 'Trọn bộ',
              genres: Array.isArray(m.category)
                ? m.category.map((c: any) => c.name).filter(Boolean)
                : ['Điện ảnh'],
              poster: { src: posterSrc, alt: title },
              backdrop: backdropSrc ? { src: backdropSrc, alt: title } : undefined,
              matchScore: 98,
              servers,
            };
          }
        }
      }
    } catch {
      // KKPhim không tìm thấy hoặc lỗi
    }

    // 2. Thử NguonC Detail (lấy nguồn phát bổ sung hoặc làm nguồn chính)
    try {
      const nRes = await fetch(`https://phim.nguonc.com/api/film/${cleanSlug}`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (nRes.ok) {
        const nJson = await nRes.json();
        if (nJson.status === 'success' && nJson.movie) {
          const m = nJson.movie;
          const ncActors = sanitizePersonList(m.casts || m.actor);
          const ncDirectors = sanitizePersonList(m.director);
          if (rawActors.length === 0) rawActors = ncActors;
          if (rawDirectors.length === 0) rawDirectors = ncDirectors;

          const title = m.name || 'Phim';
          const posterSrc = m.poster_url_webp || m.poster_url || m.thumb_url || '';
          const backdropSrc = m.thumb_url_webp || m.thumb_url || m.poster_url || '';
          const cleanContent = (m.description || '').replace(/<[^>]*>?/gm, '').trim();

          const nguoncServers: TvServer[] = (m.episodes || [])
            .map((srv: any, sIdx: number) => {
              const srvName = srv.server_name || `NguonC #${sIdx + 1}`;
              const episodes: TvServerEpisode[] = (srv.items || [])
                .map((ep: any, eIdx: number) => {
                  const epKey = ep.slug || `tap-${eIdx + 1}`;
                  const epTitle = ep.name
                    ? ep.name.startsWith('Tập')
                      ? ep.name
                      : `Tập ${ep.name}`
                    : `Tập ${eIdx + 1}`;
                  const sources: TvSource[] = [];
                  if (ep.m3u8) {
                    sources.push({ id: `${slug}-${epKey}-nc-hls`, kind: 'hls', url: ep.m3u8 });
                  }
                  if (ep.embed) {
                    sources.push({ id: `${slug}-${epKey}-nc-embed`, kind: 'embed', url: ep.embed });
                  }
                  return {
                    id: `${slug}-${epKey}-nc`,
                    key: epKey,
                    title: epTitle,
                    sources,
                    subtitles: [],
                  };
                })
                .filter((ep: TvServerEpisode) => ep.sources.length > 0);

              return {
                id: `nguonc-${sIdx + 1}`,
                provider: 'nguonc',
                label: srvName,
                episodes,
              };
            })
            .filter((s: TvServer) => s.episodes.length > 0);

          if (detail) {
            detail.servers = [...detail.servers, ...nguoncServers];
          } else if (nguoncServers.length > 0) {
            detail = {
              id: m.slug || slug,
              slug: m.slug || slug,
              title,
              originalTitle: m.original_name,
              description: cleanContent || 'Thưởng thức phim chất lượng cao trên FlexPhim TV.',
              year: Number(m.year) || undefined,
              quality: m.quality || 'HD',
              durationLabel: m.time || m.current_episode || 'Trọn bộ',
              genres: Array.isArray(m.category)
                ? m.category.map((c: any) => c.name).filter(Boolean)
                : ['Điện ảnh'],
              poster: { src: posterSrc, alt: title },
              backdrop: backdropSrc ? { src: backdropSrc, alt: title } : undefined,
              matchScore: 95,
              servers: nguoncServers,
            };
          }
        }
      }
    } catch {
      // NguonC không tìm thấy
    }

    if (detail && detail.servers.length > 0) {
      let tmdbCredits: TmdbPersonCredit[] = [];
      try {
        const anyM = detail as any;
        const [tmdbData, credits] = await Promise.allSettled([
          fetchTmdbArtwork({
            title: detail.title,
            originalTitle: detail.originalTitle,
            year: detail.year,
            tmdbId: anyM.tmdb?.id,
            tmdbType: anyM.tmdb?.type,
          }),
          fetchTmdbCredits({
            title: detail.title,
            originalTitle: detail.originalTitle,
            year: detail.year,
            tmdbId: anyM.tmdb?.id,
            tmdbType: anyM.tmdb?.type,
          }),
        ]);

        if (tmdbData.status === 'fulfilled' && tmdbData.value) {
          const val = tmdbData.value;
          if (val.backdropUrl) {
            detail.backdrop = { src: val.backdropUrl, alt: detail.title };
          }
          if (val.posterUrl) {
            detail.poster = { src: val.posterUrl, alt: detail.title };
          }
          if (val.voteAverage) {
            detail.matchScore = val.voteAverage;
            detail.rating = Number((val.voteAverage / 10).toFixed(1));
          }
          if (val.overview && (!detail.description || detail.description.length < 50)) {
            detail.description = val.overview;
          }
        }

        if (credits.status === 'fulfilled' && Array.isArray(credits.value)) {
          tmdbCredits = credits.value;
        }
      } catch {
        // Giữ artwork mặc định nếu TMDB timeout
      }

      detail.actors = rawActors;
      detail.directors = rawDirectors;
      detail.castMembers = buildPersonCredits(rawDirectors, rawActors, tmdbCredits);

      try {
        const primaryGenre = detail.genres?.[0] || 'hanh-dong';
        detail.relatedMovies = await this.getRelatedMovies(primaryGenre, detail.slug, signal);
      } catch {
        detail.relatedMovies = [];
      }

      return detail;
    }

    throw new Error('Không tìm thấy nguồn phát trực tiếp cho bộ phim này.');
  }

  async getRelatedMovies(
    primaryGenre: string,
    excludeSlug?: string,
    signal?: AbortSignal,
  ): Promise<MovieSummary[]> {
    const genreSlug = toGenreSlug(primaryGenre);
    try {
      const res = await fetch(`https://phimapi.com/v1/api/the-loai/${genreSlug}?page=1&limit=16`, {
        signal,
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        const json = await res.json();
        const cdn = json.data?.APP_DOMAIN_CDN_IMAGE || 'https://phimimg.com';
        const rawItems = (json.data?.items || []) as Array<Record<string, unknown>>;
        if (Array.isArray(rawItems) && rawItems.length > 0) {
          return rawItems
            .filter((item) => !excludeSlug || (item.slug !== excludeSlug && item._id !== excludeSlug))
            .slice(0, 14)
            .map((item) => normalizeKkMovie(item, cdn));
        }
      }
    } catch {
      // Fallback nếu kết nối chuyên mục gặp lỗi
    }

    try {
      const fallback = await this.getCatalog('latest', '', 1, signal);
      return fallback.items
        .filter((item) => !excludeSlug || item.slug !== excludeSlug)
        .slice(0, 14);
    } catch {
      return [];
    }
  }

  async getDirectHome(signal?: AbortSignal): Promise<TvHomePayload> {
    const [latestRes, seriesRes, singleRes, animeRes] = await Promise.allSettled([
      this.getCatalog('latest', '', 1, signal),
      this.getCatalog('series', '', 1, signal),
      this.getCatalog('single', '', 1, signal),
      this.getCatalog('anime', '', 1, signal),
    ]);

    const latestItems = latestRes.status === 'fulfilled' ? latestRes.value.items : [];
    const seriesItems = seriesRes.status === 'fulfilled' ? seriesRes.value.items : [];
    const singleItems = singleRes.status === 'fulfilled' ? singleRes.value.items : [];
    const animeItems = animeRes.status === 'fulfilled' ? animeRes.value.items : [];

    const heroCandidate = latestItems[0] || seriesItems[0] || singleItems[0];
    if (!heroCandidate) {
      throw new Error('Không lấy được dữ liệu phim trang chủ từ nguồn công khai');
    }

    const anyHero = heroCandidate as any;
    let heroBackdrop = heroCandidate.backdrop;
    let heroPoster = heroCandidate.poster;
    let heroScore = 99;

    try {
      const tmdbHero = await fetchTmdbArtwork({
        title: heroCandidate.title,
        originalTitle: heroCandidate.originalTitle,
        year: heroCandidate.year,
        tmdbId: anyHero.tmdb?.id,
        tmdbType: anyHero.tmdb?.type,
      });
      if (tmdbHero?.backdropUrl) {
        heroBackdrop = { src: tmdbHero.backdropUrl, alt: heroCandidate.title };
      }
      if (tmdbHero?.posterUrl) {
        heroPoster = { src: tmdbHero.posterUrl, alt: heroCandidate.title };
      }
      if (tmdbHero?.voteAverage) {
        heroScore = tmdbHero.voteAverage;
      }
    } catch {
      // Giữ artwork mặc định nếu TMDB timeout
    }

    const hero: HeroFeature = {
      ...heroCandidate,
      poster: heroPoster,
      backdrop: heroBackdrop,
      // Leave missing fields empty rather than inventing copy, runtime or genres.
      description: anyHero.description || '',
      durationLabel: anyHero.durationLabel || undefined,
      genres: anyHero.genres?.length ? anyHero.genres : [],
      matchScore: heroScore,
    };

    const sections: HomeSection[] = [];

    // 1. Top 10 Rail: 16:9 Landscape cards with solid white rank numerals (1–10)
    if (latestItems.length >= 4) {
      sections.push({
        id: 'top-10',
        title: 'Top 10 phim thịnh hành hôm nay',
        subtitle: 'Bảng xếp hạng phim được xem nhiều nhất tuần qua',
        variant: 'top10',
        items: latestItems.slice(0, 10).map((it, idx) => ({
          ...it,
          rank: idx + 1,
        })),
      });
    }

    // 2. Split Lockup Rail: 16:9 on #1c1c1e (2:3 poster on left, metadata on right)
    // Primary: series items. Fallback: partitioned latest items.
    const splitItems = seriesItems.length >= 4
      ? seriesItems.slice(0, 12)
      : latestItems.length >= 16
        ? latestItems.slice(10, 18)
        : [];

    if (splitItems.length > 0) {
      sections.push({
        id: 'series',
        title: 'Phim bộ đặc sắc',
        subtitle: 'Bộ sưu tập phim dài tập chọn lọc',
        variant: 'split',
        items: splitItems,
      });
    }

    // 3. Landscape Rail: 16:9 Full-Bleed Artwork with dark gradient vignette
    // Source: remaining latest items (index 10..22) or single items.
    const landscapeItems = latestItems.length > 10
      ? latestItems.slice(10, 22)
      : singleItems.slice(0, 10);

    if (landscapeItems.length >= 4) {
      sections.push({
        id: 'landscape-trending',
        title: 'Điện ảnh mới cập nhật',
        subtitle: 'Định dạng góc rộng 16:9 chất lượng cao',
        variant: 'landscape',
        items: landscapeItems,
      });
    }

    // 4. Portrait Standard Rails: 2:3 classic movie poster cards
    if (singleItems.length > 0) {
      sections.push({
        id: 'single',
        title: 'Phim lẻ chọn lọc',
        variant: 'standard',
        items: singleItems.slice(0, 16),
      });
    }

    if (animeItems.length > 0) {
      sections.push({
        id: 'anime',
        title: 'Anime & Hoạt hình',
        variant: 'standard',
        items: animeItems.slice(0, 16),
      });
    }

    return {
      hero,
      sections,
      generatedAt: new Date().toISOString(),
    };
  }
}

export const directMovieProvider = new DirectMovieProvider();

/**
 * Helper gọi API thông minh: Thử Backend VPS trước với timeout ngắn.
 * Nếu Backend VPS không phản hồi hoặc đang offline, tự động chuyển sang Direct Movie Provider
 * để đảm bảo trên TV không bao giờ bị đứng màn hình hay báo lỗi tải nguồn.
 */
// The backend merges every source (KKPhim, NguonC, VSMov, Xink), so a cold
// detail lookup can take a few seconds. Give it time before falling back to
// the direct provider, which only knows KKPhim and NguonC.
const BACKEND_CATALOG_TIMEOUT_MS = 5_000;
const BACKEND_DETAIL_TIMEOUT_MS = 8_000;
// One slow answer is not an outage: only repeated failures skip the backend.
const BACKEND_FAILURES_BEFORE_OFFLINE = 2;
let consecutiveBackendFailures = 0;

type BackendAttempt<T> = { ok: true; value: T } | { ok: false };

function abortError(): Error {
  return typeof DOMException === 'function'
    ? new DOMException('The operation was aborted.', 'AbortError')
    : Object.assign(new Error('The operation was aborted.'), { name: 'AbortError' });
}

/** Exposed for tests. */
export function resetBackendHealthForTests(): void {
  isBackendKnownOffline = false;
  lastProbeTime = 0;
  consecutiveBackendFailures = 0;
}

async function tryBackend<T>(
  timeoutMs: number,
  signal: AbortSignal | undefined,
  call: (signal: AbortSignal) => Promise<T>,
): Promise<BackendAttempt<T>> {
  // The APK (file://) and builds with VITE_API_BASE_URL talk to the API. The
  // Vite dev/preview servers proxy /api to it too, so use it there as well:
  // otherwise local testing only ever saw the KKPhim/NguonC fallback (which
  // misses titles whose KKPhim slug differs) and none of FP, VSMov or bilingual.
  const servedByVite = import.meta.env.DEV || /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname);
  const hasConfiguredBackend =
    Boolean(import.meta.env.VITE_API_BASE_URL) || isPackagedApp || servedByVite;
  if (!hasConfiguredBackend) return { ok: false };
  if (signal?.aborted) throw abortError();
  const now = Date.now();
  if (isBackendKnownOffline && now - lastProbeTime < PROBE_INTERVAL_MS) return { ok: false };
  lastProbeTime = now;

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const value = await call(controller.signal);
    consecutiveBackendFailures = 0;
    isBackendKnownOffline = false;
    return { ok: true, value };
  } catch (error) {
    // The screen that asked went away: not the backend's fault.
    if (signal?.aborted && !timedOut) throw abortError();
    const status = error instanceof TvApiError ? error.status : undefined;
    // A 4xx (for example an unknown slug) means the backend is up.
    if (status !== undefined && status < 500) return { ok: false };
    consecutiveBackendFailures += 1;
    if (consecutiveBackendFailures >= BACKEND_FAILURES_BEFORE_OFFLINE) isBackendKnownOffline = true;
    return { ok: false };
  } finally {
    window.clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}

export async function getSmartCatalog(
  kind: string,
  query: string,
  page: number,
  signal?: AbortSignal,
): Promise<{ items: MovieSummary[]; page: number; hasMore: boolean }> {
  const attempt = await tryBackend(BACKEND_CATALOG_TIMEOUT_MS, signal, (backendSignal) =>
    tvClient.getCatalog(kind, query, page, backendSignal),
  );
  if (attempt.ok) {
    return {
      items: attempt.value.items,
      page: attempt.value.page,
      hasMore: attempt.value.items.length >= 24,
    };
  }

  // Fallback trực tiếp tới nhà cung cấp nguồn phim công khai
  return directMovieProvider.getCatalog(kind, query, page, signal);
}

/**
 * Every server stays on offer: the embed-only ones (NguonC's streamc.xyz,
 * for example) are often the only Thuyết minh or Song ngữ version, and they
 * play in the provider's own player. Direct (HLS/file) servers come first,
 * because they play in our player (ExoPlayer in the app) and start fastest.
 */
export function preferDirectServers(detail: TvDetail): TvDetail {
  const servers = Array.isArray(detail.servers) ? detail.servers : [];
  const direct = servers.filter(isDirectServer);
  if (direct.length === 0 || direct.length === servers.length) return detail;
  return { ...detail, servers: [...direct, ...servers.filter((server) => !isDirectServer(server))] };
}

export async function getSmartDetail(slug: string, signal?: AbortSignal): Promise<TvDetail> {
  const attempt = await tryBackend(BACKEND_DETAIL_TIMEOUT_MS, signal, (backendSignal) =>
    tvClient.getDetail(slug, backendSignal),
  );
  if (attempt.ok && Array.isArray(attempt.value.servers) && attempt.value.servers.length > 0) {
    return preferDirectServers(attempt.value);
  }

  return preferDirectServers(await directMovieProvider.getDetail(slug, signal));
}

export async function getRelatedMovies(
  primaryGenre: string,
  excludeSlug?: string,
  signal?: AbortSignal,
): Promise<MovieSummary[]> {
  return directMovieProvider.getRelatedMovies(primaryGenre, excludeSlug, signal);
}


