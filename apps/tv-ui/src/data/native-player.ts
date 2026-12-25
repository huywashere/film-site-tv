import type { TvPlaybackItem } from '../types/playback';

/**
 * Bridge to the Android app's native player (ExoPlayer / Media3).
 *
 * Only HLS (m3u8) episodes go to it: they get hardware decoding and smooth
 * seeking. Embed sources keep their provider's own page player and files keep
 * the web player, as before. Outside the APK (browser, dev server) there is
 * no bridge and everything plays on the web as it always has.
 */
type NativeBridge = { play: (payload: string) => boolean };

export type NativePlayerEpisode = {
  /** Position of the episode in the web playback item. */
  index: number;
  key: string;
  title: string;
  url: string;
  subtitles: Array<{ url: string; label: string; language: string }>;
};

export type NativePlayerPayload = {
  movieId: string;
  title: string;
  serverLabel: string;
  startEpisode: number;
  startPositionMs: number;
  episodes: NativePlayerEpisode[];
};

/** What the native player reports when it closes. */
export type NativePlayerResult = {
  movieId: string;
  episodeIndex: number;
  episodeKey: string;
  positionMs: number;
  durationMs: number;
  /** The stream would not play natively: open the same episode in the web player. */
  fallback: boolean;
};

declare global {
  interface Window {
    FlexPhimNative?: NativeBridge;
    /** Given only to the app's own page; the bridge refuses requests without it. */
    __flexphimNativeToken?: string;
    __flexphimNativeResult?: (result: NativePlayerResult | string) => void;
  }
}

const isHttpUrl = (value: string) => /^https?:\/\//i.test(value);

function bridge(): NativeBridge | null {
  if (typeof window === 'undefined' || typeof window.__flexphimNativeToken !== 'string') return null;
  const candidate = window.FlexPhimNative;
  return candidate && typeof candidate.play === 'function' ? candidate : null;
}

export function canPlayNatively(item: TvPlaybackItem, episodeIndex: number): boolean {
  const episode = item.episodes[episodeIndex];
  return Boolean(bridge() && episode?.sourceKind === 'hls' && isHttpUrl(episode.sourceUrl));
}

/** The episodes the native player gets: this server's HLS episodes, in order. */
export function nativePayload(item: TvPlaybackItem, episodeIndex: number, resumeSeconds = 0): NativePlayerPayload {
  const episodes: NativePlayerEpisode[] = item.episodes.flatMap((episode, index) =>
    episode.sourceKind === 'hls' && isHttpUrl(episode.sourceUrl)
      ? [{
          index,
          key: episode.key || String(index + 1),
          title: episode.title || `Tập ${index + 1}`,
          url: episode.sourceUrl,
          subtitles: (episode.subtitles ?? [])
            .filter((track) => isHttpUrl(track.url))
            .map((track) => ({ url: track.url, label: track.label, language: track.language })),
        }]
      : [],
  );
  return {
    movieId: item.id,
    title: item.title,
    serverLabel: item.serverLabel || 'FlexPhim',
    startEpisode: Math.max(0, episodes.findIndex((episode) => episode.index === episodeIndex)),
    startPositionMs: Math.max(0, Math.floor(resumeSeconds * 1000)),
    episodes,
  };
}

/** Opens the native player; false when it is unavailable or refused the request. */
export function playNatively(item: TvPlaybackItem, episodeIndex: number, resumeSeconds = 0): boolean {
  const native = bridge();
  if (!native || !canPlayNatively(item, episodeIndex)) return false;
  try {
    const payload = { ...nativePayload(item, episodeIndex, resumeSeconds), token: window.__flexphimNativeToken };
    return native.play(JSON.stringify(payload)) === true;
  } catch {
    return false;
  }
}

export function parseNativeResult(raw: unknown): NativePlayerResult | null {
  let value = raw;
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return null; }
  }
  if (!value || typeof value !== 'object') return null;
  const result = value as Record<string, unknown>;
  const number = (field: unknown) => (typeof field === 'number' && Number.isFinite(field) ? field : 0);
  if (typeof result.movieId !== 'string') return null;
  return {
    movieId: result.movieId,
    episodeIndex: Math.max(0, Math.floor(number(result.episodeIndex))),
    episodeKey: typeof result.episodeKey === 'string' ? result.episodeKey : '',
    positionMs: Math.max(0, number(result.positionMs)),
    durationMs: Math.max(0, number(result.durationMs)),
    fallback: result.fallback === true,
  };
}

/** Called by the Android app when its player closes. Returns a cleanup. */
export function onNativePlayerResult(handler: (result: NativePlayerResult) => void): () => void {
  const receive = (raw: NativePlayerResult | string) => {
    const result = parseNativeResult(raw);
    if (result) handler(result);
  };
  window.__flexphimNativeResult = receive;
  return () => {
    if (window.__flexphimNativeResult === receive) delete window.__flexphimNativeResult;
  };
}
