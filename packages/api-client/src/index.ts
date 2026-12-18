import type {
  ApiEnvelope,
  TvHomePayload,
  TvDetail, MovieSummary, TvUser, TvHistory, TvWatchlistEntry,
} from "@netphim/tv-contracts";

export type TvApiClientOptions = {
  baseUrl: string;
  timeoutMs?: number;
  getAccessToken?: () => string | undefined;
  fetchImpl?: typeof fetch;
};

export class TvApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = "TvApiError";
  }
}

export class TvApiClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly getAccessToken?: () => string | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(options: TvApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? 6_000;
    this.getAccessToken = options.getAccessToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  getHome(signal?: AbortSignal) {
    return this.request<TvHomePayload>("/api/v1/tv/home", { signal });
  }

  getDetail(slug: string, signal?: AbortSignal) { return this.request<TvDetail>(`/api/v1/tv/movies/${encodeURIComponent(slug)}`, { signal }); }
  getCatalog(kind = 'latest', q = '', page = 1, signal?: AbortSignal) { return this.request<{items: MovieSummary[]; page: number}>(`/api/v1/tv/catalog?${new URLSearchParams({kind, q, page: String(page)})}`, { signal }); }
  getMe() { return this.request<TvUser>('/api/v1/auth/me'); }
  getHistory() { return this.request<TvHistory[]>('/api/v1/users/me/watch-history'); }
  saveHistory(data: TvHistory) { return this.request('/api/v1/users/me/watch-history', {method: 'PUT', body: JSON.stringify(data)}); }
  getWatchlist() { return this.request<TvWatchlistEntry[]>('/api/v1/users/me/watchlist'); }
  addWatchlist(movie: MovieSummary) { return this.request('/api/v1/users/me/watchlist', {method: 'PUT', body: JSON.stringify({movieId: movie.id, title: movie.title, thumbUrl: movie.poster.src})}); }
  removeWatchlist(movieId: string) { return this.request('/api/v1/users/me/watchlist/remove', {method: 'PUT', body: JSON.stringify({movieId})}); }
  removeHistory(movieId: string) {
    return this.request('/api/v1/users/me/watch-history/remove', {
      method: 'PUT',
      body: JSON.stringify({ movieId }),
    }).catch(() => {
      return this.request(`/api/v1/users/me/watch-history?movieId=${encodeURIComponent(movieId)}`, {
        method: 'DELETE',
      });
    });
  }
  startDevice() { return this.request<{deviceCode: string; userCode: string; verificationUri: string; interval: number}>('/api/v1/tv/device/start', {method: 'POST'}); }
  pollDevice(deviceCode: string) { return this.request<{status: string; accessToken?: string; refreshToken?: string}>('/api/v1/tv/device/poll', {method: 'POST', body: JSON.stringify({deviceCode})}); }
  refreshSession(refreshToken: string) { return this.request<{accessToken: string; refreshToken: string}>('/api/v1/tv/device/refresh', {method: 'POST', body: JSON.stringify({refreshToken})}); }
  logout() { return this.request('/api/v1/auth/logout', {method: 'POST'}); }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    if (!this.baseUrl) {
      throw new TvApiError("TV API base URL is not configured");
    }

    const timeoutController = new AbortController();
    const timeoutId = window.setTimeout(
      () => timeoutController.abort("request-timeout"),
      this.timeoutMs,
    );
    const cancel = () => timeoutController.abort();
    if (init.signal?.aborted) cancel();
    else init.signal?.addEventListener('abort', cancel, { once: true });
    const token = this.getAccessToken?.();

    try {
      const fetchRequest = this.fetchImpl;
      const response = await fetchRequest(`${this.baseUrl}${path}`, {
        ...init,
        signal: timeoutController.signal,
        credentials: typeof window !== 'undefined' && window.location?.protocol === 'file:' ? 'omit' : 'include',
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
      const requestId = response.headers.get("x-request-id") ?? undefined;

      if (!response.ok) {
        throw new TvApiError(
          `TV API request failed with status ${response.status}`,
          response.status,
          requestId,
        );
      }

      const payload: unknown = await response.json();
      if (payload === null || typeof payload !== 'object') throw new TvApiError('Phản hồi API không hợp lệ');
      return ('data' in payload ? (payload as ApiEnvelope<T>).data : payload) as T;
    } catch (error) {
      if (error instanceof TvApiError) throw error;
      if (timeoutController.signal.aborted) {
        throw new TvApiError("TV API request timed out");
      }
      throw new TvApiError(
        error instanceof Error ? error.message : "Unknown TV API error",
      );
    } finally {
      window.clearTimeout(timeoutId);
      init.signal?.removeEventListener('abort', cancel);
    }
  }
}
