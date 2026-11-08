import { describe, expect, it } from 'vitest';
import type { PersonCredit, TvDetail, MovieSummary } from '../src/index';

describe('Contracts - PersonCredit and TvDetail', () => {
  it('creates valid PersonCredit objects for actor and director', () => {
    const director: PersonCredit = {
      id: 101,
      name: 'Christopher Nolan',
      role: 'director',
      character: 'Đạo diễn',
      avatarUrl: 'https://image.tmdb.org/t/p/w185/profile1.jpg',
    };

    const actor: PersonCredit = {
      id: 202,
      name: 'Cillian Murphy',
      role: 'actor',
      character: 'J. Robert Oppenheimer',
      avatarUrl: 'https://image.tmdb.org/t/p/w185/profile2.jpg',
    };

    expect(director.role).toBe('director');
    expect(director.name).toBe('Christopher Nolan');
    expect(actor.role).toBe('actor');
    expect(actor.character).toBe('J. Robert Oppenheimer');
  });

  it('supports TvDetail extended with actors, directors, castMembers, and relatedMovies', () => {
    const relatedSample: MovieSummary = {
      id: 'movie-interstellar',
      slug: 'interstellar',
      title: 'Interstellar',
      poster: { src: 'https://phimimg.com/poster.jpg', alt: 'Interstellar' },
      year: 2014,
    };

    const detail: TvDetail = {
      id: 'movie-oppenheimer',
      slug: 'oppenheimer',
      title: 'Oppenheimer',
      description: 'The story of J. Robert Oppenheimer.',
      genres: ['Lịch sử', 'Chính kịch'],
      poster: { src: 'https://phimimg.com/opp.jpg', alt: 'Oppenheimer' },
      servers: [
        {
          id: 'server-1',
          label: 'VIP FHD',
          provider: 'kkphim',
          episodes: [
            {
              id: 'ep-1',
              key: 'tap-1',
              title: 'Full Movie',
              sources: [{ id: 'src-1', kind: 'hls', url: 'https://stream.com/opp.m3u8' }],
              subtitles: [],
            },
          ],
        },
      ],
      actors: ['Cillian Murphy', 'Emily Blunt'],
      directors: ['Christopher Nolan'],
      castMembers: [
        { name: 'Christopher Nolan', role: 'director', character: 'Đạo diễn' },
        { name: 'Cillian Murphy', role: 'actor', character: 'Oppenheimer' },
      ],
      relatedMovies: [relatedSample],
    };

    expect(detail.castMembers).toHaveLength(2);
    expect(detail.relatedMovies).toHaveLength(1);
    expect(detail.directors).toContain('Christopher Nolan');
    expect(detail.actors).toContain('Cillian Murphy');
  });
});
