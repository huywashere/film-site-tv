import type { TvDetail, TvServer } from '@netphim/tv-contracts';
import type { TvPlaybackItem } from '../types/playback';
export function playbackForServer(detail: TvDetail, server: TvServer, resumeSeconds = 0): TvPlaybackItem {
  const episodes = server.episodes.flatMap((episode, index) => {
    const source = episode.sources.find(s => s.kind !== 'embed') || episode.sources[0];
    return source ? [{id: episode.id, key: episode.key, episodeNumber: index + 1, title: episode.title, durationLabel: '', sourceUrl: source.url, sourceKind: source.kind, subtitles: episode.subtitles}] : [];
  });
  if (!episodes.length) throw new Error('Nguồn này chưa có tập có thể phát');
  return {...detail, posterUrl: detail.poster.src, backdropUrl: detail.backdrop?.src, serverId: server.id, serverLabel: server.label, episodes, resumeSeconds};
}
