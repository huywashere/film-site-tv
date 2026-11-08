import type { Page } from '@playwright/test';
export const sampleMovie = {id: 'sample', slug: 'sample', title: 'Phim kiểm tra', description: 'Nội dung phim kiểm tra', genres: ['Hành động'], poster: {src: '/artwork/poster-code.jpg', alt: 'Phim kiểm tra'}, backdrop: {src: '/artwork/netphim-tv-hero.webp', alt: 'Phim kiểm tra'}};
export async function mockTvApi(page: Page) {
  await page.route('**/api/v1/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/auth/me')) return route.fulfill({status: 401, json: {message: 'Unauthorized'}});
    if (path.endsWith('/tv/home')) return route.fulfill({json: {data: {hero: sampleMovie, sections: [{id: 'latest', title: 'Mới cập nhật', items: [sampleMovie, {...sampleMovie, id: 'second', slug: 'second', title: 'Phim thứ hai'}, {...sampleMovie, id: 'third', slug: 'third', title: 'Phim thứ ba'}]}], generatedAt: '2026-11-04'}}});
    if (path.endsWith('/tv/catalog')) return route.fulfill({json: {data: {items: [sampleMovie], page: 1}}});
    if (path.includes('/tv/movies/')) return route.fulfill({json: {data: {...sampleMovie, servers: ['kkphim', 'ophim', 'nguonc', 'vsmov', 'vicdn', 'xink', 'fp'].map(provider => ({id: provider, provider, label: provider, episodes: [1,2].map(n => ({id: `${provider}:${n}`, key: String(n), title: `Tập ${n}`, subtitles: [], sources: [{id: provider, kind: 'hls', url: `https://media.example/${n}.m3u8`}]}))}))}}});
    return route.fulfill({json: {data: []}});
  });
}
