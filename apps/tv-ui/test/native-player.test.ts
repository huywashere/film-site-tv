import { afterEach, describe, expect, it, vi } from 'vitest';
import { canPlayNatively, nativePayload, onNativePlayerResult, parseNativeResult, playNatively } from '../src/data/native-player';
import type { TvPlaybackItem } from '../src/types/playback';

const item: TvPlaybackItem = {
  id: 'movie-1',
  slug: 'movie-1',
  title: 'Phim A',
  posterUrl: 'https://img/a.jpg',
  serverLabel: 'Vietsub',
  episodes: [
    { id: 'e1', key: '1', episodeNumber: 1, title: 'Tập 1', durationLabel: '', sourceUrl: 'https://cdn/1/index.m3u8', sourceKind: 'hls',
      subtitles: [{ url: 'https://cdn/1.vtt', label: 'Tiếng Việt', language: 'vi' }, { url: 'javascript:x', label: 'x', language: 'x' }] },
    { id: 'e2', key: '2', episodeNumber: 2, title: 'Tập 2', durationLabel: '', sourceUrl: 'https://embed.example/2', sourceKind: 'embed' },
    { id: 'e3', key: '3', episodeNumber: 3, title: 'Tập 3', durationLabel: '', sourceUrl: 'https://cdn/3/index.m3u8', sourceKind: 'hls' },
  ],
};

afterEach(() => {
  delete window.FlexPhimNative;
  delete window.__flexphimNativeToken;
  delete window.__flexphimNativeResult;
});

describe('native player bridge', () => {
  it('stays on the web player outside the Android app', () => {
    expect(canPlayNatively(item, 0)).toBe(false);
    expect(playNatively(item, 0)).toBe(false);
  });

  it('needs the token the app gives its own page', () => {
    window.FlexPhimNative = { play: vi.fn(() => true) };
    expect(canPlayNatively(item, 0)).toBe(false);
    window.__flexphimNativeToken = 'secret';
    expect(canPlayNatively(item, 0)).toBe(true);
  });

  it('sends only m3u8 episodes; embeds keep their own player', () => {
    const play = vi.fn(() => true);
    window.FlexPhimNative = { play };
    window.__flexphimNativeToken = 'secret';
    expect(canPlayNatively(item, 1)).toBe(false);
    expect(playNatively(item, 1)).toBe(false);

    expect(playNatively(item, 2, 95.5)).toBe(true);
    const sent = JSON.parse(play.mock.calls[0][0] as string);
    expect(sent.token).toBe('secret');
    expect(sent.episodes.map((e: { index: number }) => e.index)).toEqual([0, 2]);
    expect(sent.startEpisode).toBe(1);
    expect(sent.startPositionMs).toBe(95500);
  });

  it('keeps only web subtitle links', () => {
    const payload = nativePayload(item, 0);
    expect(payload.episodes[0].subtitles).toEqual([{ url: 'https://cdn/1.vtt', label: 'Tiếng Việt', language: 'vi' }]);
  });

  it('reads the result the app sends back', () => {
    const handler = vi.fn();
    const stop = onNativePlayerResult(handler);
    window.__flexphimNativeResult?.(JSON.stringify({ movieId: 'movie-1', episodeIndex: 2, episodeKey: '3', positionMs: 61000, durationMs: 2.4e6, fallback: true }));
    expect(handler).toHaveBeenCalledWith({ movieId: 'movie-1', episodeIndex: 2, episodeKey: '3', positionMs: 61000, durationMs: 2.4e6, fallback: true });
    stop();
    expect(window.__flexphimNativeResult).toBeUndefined();
    expect(parseNativeResult('not json')).toBeNull();
    expect(parseNativeResult({ positionMs: 1 })).toBeNull();
  });
});
