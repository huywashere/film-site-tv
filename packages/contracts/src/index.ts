export type ImageAsset = {
  src: string;
  alt: string;
  blurDataUrl?: string;
};

export type MovieSummary = {
  id: string;
  slug: string;
  title: string;
  originalTitle?: string;
  year?: number;
  quality?: string;
  progressPercent?: number;
  remainingTime?: string;
  poster: ImageAsset;
  backdrop?: ImageAsset;
  rank?: number;
  matchScore?: number;
  rating?: number; // TMDB vote_average (0-10)
  logo?: ImageAsset;
  genres?: string[];
  durationLabel?: string;
  contentRating?: string;
  badges?: string[];
  country?: string;
};

export type HeroFeature = MovieSummary & {
  description: string;
  /** Title artwork chosen in the admin's Hero Banners; shown instead of the text title. */
  titleLogo?: ImageAsset;
  durationLabel?: string;
  genres: string[];
};

export type HomeSectionVariant = "standard" | "top10" | "landscape" | "continue" | "split";

export type HomeSection = {
  id: string;
  title: string;
  subtitle?: string;
  variant?: HomeSectionVariant;
  items: MovieSummary[];
};

export type TvHomePayload = {
  hero: HeroFeature;
  /** Hero Banners chosen in the admin, in order; the TV hero rotates through them. */
  heroes?: HeroFeature[];
  sections: HomeSection[];
  generatedAt: string;
};

export type PlaybackSource = {
  id: string;
  label: string;
  manifestUrl: string;
  mimeType: "application/vnd.apple.mpegurl";
  expiresAt?: string;
};

export type PlaybackSession = {
  sessionId: string;
  movieId: string;
  episodeId?: string;
  sources: PlaybackSource[];
};

export type ApiEnvelope<T> = {
  data: T;
  requestId?: string;
};

export type PersonCredit = {
  id?: string | number;
  name: string;
  role: 'actor' | 'director';
  character?: string;
  avatarUrl?: string;
};

export type TvSource = { id: string; kind: 'hls' | 'file' | 'embed'; url: string };
export type TvTrack = { label: string; language: string; url: string };
export type TvServerEpisode = { id: string; key: string; title: string; sources: TvSource[]; subtitles: TvTrack[] };
export type TvServer = { id: string; provider: string; label: string; episodes: TvServerEpisode[] };
export type TvDetail = HeroFeature & {
  servers: TvServer[];
  actors?: string[];
  directors?: string[];
  castMembers?: PersonCredit[];
  relatedMovies?: MovieSummary[];
};
export type TvUser = { id: string; username: string; email?: string };
export type TvHistory = { movieId: string; movieTitle: string; movieThumb?: string; episode?: string; progress: number; duration: number; serverName?: string };
export type TvWatchlistEntry = { movieId: string; movie?: { id: string; title: string; thumbUrl?: string; posterUrl?: string } };
