export type TvEpisode = {
  id: string;
  episodeNumber: number;
  title: string;
  durationLabel: string;
  thumbnailUrl?: string;
  sourceUrl: string;
  sourceKind?: 'hls' | 'file' | 'embed';
  key?: string;
  subtitles?: Array<{ label: string; language: string; url: string }>;
};

export type TvPlaybackItem = {
  id: string;
  slug: string;
  title: string;
  originalTitle?: string;
  year?: number;
  quality?: string;
  genres?: string[];
  description?: string;
  backdropUrl?: string;
  posterUrl: string;
  episodes: TvEpisode[];
  serverId?: string;
  serverLabel?: string;
  resumeSeconds?: number;
};

export type TvPlayerOptions = {
  initialEpisodeIndex?: number;
  startPositionSeconds?: number;
};
