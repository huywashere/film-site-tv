import type { MovieSummary } from '@netphim/tv-contracts';
import { describe, expect, it } from 'vitest';
import { uniqueMovies } from '../src/data/unique-movies';

const movie = (slug: string, title: string, year: number, poster = `https://img/${slug}.jpg`, originalTitle = ''): MovieSummary =>
  ({ id: slug, slug, title, originalTitle, year, poster: { src: poster, alt: title } }) as MovieSummary;

describe('uniqueMovies', () => {
  it('drops the same film listed under another slug or original title', () => {
    const list = uniqueMovies([
      movie('100-ngay-lua-doi', '100 Ngày Lừa Dối', 2026),
      movie('100-ngay-lua-doi-tv-293607', '100 Ngày Lừa Dối', 2026),
      movie('trong-giap', 'Trọng Giáp Hiệp Sĩ', 2026, 'https://a.jpg', 'The Exiled Heavy Knight'),
      movie('trong-giap-2', 'Trọng giáp hiệp sĩ', 2026, 'https://b.jpg', 'Tsuihou sareta, The Exiled Heavy Knight'),
    ]);
    expect(list.map((m) => m.slug)).toEqual(['100-ngay-lua-doi', 'trong-giap']);
  });

  it('keeps the copy that has a poster, and keeps remakes from other years', () => {
    const list = uniqueMovies([
      movie('mummy-a', "Lee Cronin's The Mummy", 2026, ''),
      movie('mummy-b', "Lee Cronin's The Mummy", 2026),
      movie('mummy-1999', 'The Mummy', 1999),
      movie('mummy-2017', 'The Mummy', 2017),
    ]);
    expect(list.map((m) => m.slug)).toEqual(['mummy-b', 'mummy-1999', 'mummy-2017']);
  });
});
