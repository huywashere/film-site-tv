import type { Page } from '@playwright/test';

export const sampleMovie = {
  id: 'sample',
  slug: 'sample',
  title: 'Phim kiểm tra',
  description: 'Nội dung phim kiểm tra',
  genres: ['Hành động'],
  poster: { src: '/artwork/poster-code.jpg', alt: 'Phim kiểm tra' },
  backdrop: { src: '/artwork/netphim-tv-hero.webp', alt: 'Phim kiểm tra' },
};

export const sampleServers = [
  'kkphim',
  'ophim',
  'nguonc',
  'vsmov',
  'vicdn',
  'xink',
  'fp',
].map((provider) => ({
  id: provider,
  provider,
  label: provider,
  episodes: [1, 2].map((n) => ({
    id: `${provider}:${n}`,
    key: String(n),
    title: `Tập ${n}`,
    subtitles: [
      { label: 'Tiếng Việt', language: 'vi', url: 'https://media.example/sub-vi.vtt' },
      { label: 'Tiếng Anh', language: 'en', url: 'https://media.example/sub-en.vtt' },
    ],
    sources: [{ id: provider, kind: 'hls' as const, url: `https://media.example/${n}.m3u8` }],
  })),
}));

export async function mockTvApi(page: Page) {
  // Mock internal backend API
  await page.route('**/api/v1/**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/me')) return route.fulfill({ status: 401, json: { message: 'Unauthorized' } });
    if (path.endsWith('/tv/home')) {
      return route.fulfill({
        json: {
          data: {
            hero: sampleMovie,
            sections: [
              {
                id: 'latest',
                title: 'Mới cập nhật',
                items: [
                  sampleMovie,
                  { ...sampleMovie, id: 'second', slug: 'second', title: 'Phim thứ hai' },
                  { ...sampleMovie, id: 'third', slug: 'third', title: 'Phim thứ ba' },
                ],
              },
            ],
            generatedAt: '2026-11-04',
          },
        },
      });
    }
    if (path.endsWith('/tv/catalog')) {
      return route.fulfill({ json: { data: { items: [sampleMovie], page: 1 } } });
    }
    if (path.includes('/tv/movies/')) {
      return route.fulfill({
        json: {
          data: {
            ...sampleMovie,
            servers: sampleServers,
            actors: ['Diễn viên Alpha', 'Diễn viên Beta'],
            directors: ['Đạo diễn Gamma'],
            castMembers: [
              { id: 'act-1', name: 'Diễn viên Alpha', role: 'actor', character: 'Nhân vật chính' },
              { id: 'act-2', name: 'Diễn viên Beta', role: 'actor', character: 'Nhân vật phụ' },
              { id: 'dir-1', name: 'Đạo diễn Gamma', role: 'director', character: 'Đạo diễn' },
            ],
            relatedMovies: [
              { ...sampleMovie, id: 'rel-1', slug: 'rel-1', title: 'Phim liên quan 1' },
              { ...sampleMovie, id: 'rel-2', slug: 'rel-2', title: 'Phim liên quan 2' },
            ],
          },
        },
      });
    }
    return route.fulfill({ json: { data: [] } });
  });

  // Mock public movie provider endpoints (phimapi.com)
  await page.route('https://phimapi.com/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/the-loai') || url.pathname.includes('/danh-sach')) {
      return route.fulfill({
        json: {
          status: true,
          data: {
            APP_DOMAIN_CDN_IMAGE: '',
            items: [
              {
                _id: 'rel-1',
                slug: 'rel-1',
                name: 'Phim tương tự 1',
                origin_name: 'Related Movie 1',
                year: 2024,
                quality: 'FHD',
                category: [{ name: 'Hành động' }],
                poster_url: '/artwork/poster-code.jpg',
                thumb_url: '/artwork/netphim-tv-hero.webp',
              },
              {
                _id: 'rel-2',
                slug: 'rel-2',
                name: 'Phim tương tự 2',
                origin_name: 'Related Movie 2',
                year: 2023,
                quality: 'FHD',
                category: [{ name: 'Hành động' }],
                poster_url: '/artwork/poster-code.jpg',
                thumb_url: '/artwork/netphim-tv-hero.webp',
              },
            ],
          },
        },
      });
    }
    if (url.pathname.includes('/phim/')) {
      const isRel = url.pathname.includes('rel-1') || url.pathname.includes('rel-2');
      const movieSlug = isRel ? 'rel-1' : 'sample';
      const movieTitle = isRel ? 'Phim tương tự 1' : 'Phim kiểm tra';
      return route.fulfill({
        json: {
          status: true,
          movie: {
            _id: movieSlug,
            slug: movieSlug,
            name: movieTitle,
            origin_name: 'Test Movie',
            content: 'Nội dung phim kiểm tra',
            year: 2024,
            quality: 'FHD',
            time: '120 phút',
            category: [{ name: 'Hành động' }],
            poster_url: '/artwork/poster-code.jpg',
            thumb_url: '/artwork/netphim-tv-hero.webp',
          },
          episodes: sampleServers.map((s) => ({
            server_name: s.label,
            server_data: [
              { name: 'Tập 1', slug: 'tap-1', link_m3u8: 'https://media.example/1.m3u8' },
              { name: 'Tập 2', slug: 'tap-2', link_m3u8: 'https://media.example/2.m3u8' },
            ],
          })),
        },
      });
    }
    if (url.pathname.includes('/tim-kiem')) {
      return route.fulfill({
        json: {
          status: true,
          data: {
            APP_DOMAIN_CDN_IMAGE: '',
            items: [
              {
                _id: 'sample',
                slug: 'sample',
                name: 'Phim kiểm tra',
                origin_name: 'Test Movie',
                year: 2024,
                quality: 'FHD',
                category: [{ name: 'Hành động' }],
                poster_url: '/artwork/poster-code.jpg',
                thumb_url: '/artwork/netphim-tv-hero.webp',
              },
            ],
          },
        },
      });
    }
    return route.fulfill({
      json: {
        status: true,
        data: {
          APP_DOMAIN_CDN_IMAGE: '',
          items: [
            {
              _id: 'sample',
              slug: 'sample',
              name: 'Phim kiểm tra',
              year: 2024,
              quality: 'FHD',
              category: [{ name: 'Hành động' }],
              poster_url: '/artwork/poster-code.jpg',
              thumb_url: '/artwork/netphim-tv-hero.webp',
            },
          ],
        },
      },
    });
  });

  // Mock public movie provider endpoints (phim.nguonc.com)
  await page.route('https://phim.nguonc.com/**', async (route) => {
    return route.fulfill({
      json: {
        status: 'success',
        items: [
          {
            slug: 'sample',
            name: 'Phim kiểm tra',
            original_name: 'Test Movie',
            year: 2024,
            quality: 'HD',
            category: [{ name: 'Hành động' }],
            poster_url: '/artwork/poster-code.jpg',
            thumb_url: '/artwork/netphim-tv-hero.webp',
          },
        ],
      },
    });
  });

  // Mock TMDB API
  await page.route('https://api.tmdb.org/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.includes('/credits')) {
      return route.fulfill({
        json: {
          cast: [
            { id: 101, name: 'Diễn viên Alpha', character: 'Nhân vật chính', profile_path: '/alpha.jpg' },
            { id: 102, name: 'Diễn viên Beta', character: 'Nhân vật phụ', profile_path: '/beta.jpg' },
          ],
          crew: [
            { id: 201, name: 'Đạo diễn Gamma', job: 'Director', profile_path: '/gamma.jpg' },
          ],
        },
      });
    }
    return route.fulfill({
      json: {
        results: [
          {
            id: 999,
            media_type: 'movie',
            title: 'Phim kiểm tra',
            backdrop_path: '/netphim-tv-hero.webp',
            poster_path: '/poster-code.jpg',
            vote_average: 9.8,
            overview: 'Nội dung phim kiểm tra',
          },
        ],
      },
    });
  });
}
