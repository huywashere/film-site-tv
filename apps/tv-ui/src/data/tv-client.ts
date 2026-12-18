import { TvApiClient } from '@netphim/tv-api-client';
import { tvStorage } from './tv-storage';

let accessToken: string | undefined = tvStorage.getAccessToken();

export const setTvAccessToken = (token?: string) => {
  accessToken = token;
  tvStorage.setAccessToken(token);
};

export const tvClient = new TvApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || (window.location.protocol === 'file:' ? 'https://flexphim.top' : window.location.origin),
  timeoutMs: 18_000,
  getAccessToken: () => accessToken || tvStorage.getAccessToken(),
});
