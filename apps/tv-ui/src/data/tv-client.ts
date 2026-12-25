import { TvApiClient } from '@netphim/tv-api-client';
import { tvStorage } from './tv-storage';

let accessToken: string | undefined = tvStorage.getAccessToken();

export const setTvAccessToken = (token?: string) => {
  accessToken = token;
  tvStorage.setAccessToken(token);
};

// Packaged apps (Android file://, Samsung and LG app URLs) have no web origin
// of their own: they call the production site.
export const tvBaseUrl: string =
  import.meta.env.VITE_API_BASE_URL || (/^https?:$/.test(window.location.protocol) ? window.location.origin : 'https://flexphim.top');

export const tvClient = new TvApiClient({
  baseUrl: tvBaseUrl,
  timeoutMs: 18_000,
  getAccessToken: () => accessToken || tvStorage.getAccessToken(),
});
