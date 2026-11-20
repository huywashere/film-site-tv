import type { TvHistory, TvWatchlistEntry } from '@netphim/tv-contracts';

const REFRESH_TOKEN_KEY = 'flexphim_tv_refresh_token';
const ACCESS_TOKEN_KEY = 'flexphim_tv_access_token';
const LOCAL_HISTORY_KEY = 'flexphim_tv_local_history';
const LOCAL_WATCHLIST_KEY = 'flexphim_tv_local_watchlist';
const SETTINGS_KEY = 'flexphim_tv_settings';

export type TvSettings = {
  liteMode: boolean; // Tối ưu GPU cho TV cấu hình yếu (tắt blur nặng)
  subtitleSize: 'small' | 'medium' | 'large'; // Cỡ chữ phụ đề cho TV
  aspectRatio: 'contain' | 'cover' | 'fill'; // Tỷ lệ khung hình
  autoAdvanceNext: boolean; // Tự động chuyển tập tiếp theo
};

export const defaultTvSettings: TvSettings = {
  liteMode: false,
  subtitleSize: 'medium',
  aspectRatio: 'contain',
  autoAdvanceNext: true,
};

export const tvStorage = {
  getRefreshToken(): string | undefined {
    try {
      return localStorage.getItem(REFRESH_TOKEN_KEY) || undefined;
    } catch {
      return undefined;
    }
  },
  setRefreshToken(token?: string) {
    try {
      if (token) localStorage.setItem(REFRESH_TOKEN_KEY, token);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
    } catch {
      // ignore storage errors
    }
  },
  getAccessToken(): string | undefined {
    try {
      return localStorage.getItem(ACCESS_TOKEN_KEY) || undefined;
    } catch {
      return undefined;
    }
  },
  setAccessToken(token?: string) {
    try {
      if (token) localStorage.setItem(ACCESS_TOKEN_KEY, token);
      else localStorage.removeItem(ACCESS_TOKEN_KEY);
    } catch {
      // ignore
    }
  },
  clearTokens() {
    try {
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(ACCESS_TOKEN_KEY);
    } catch {
      // ignore
    }
  },

  // Local Watch History (hỗ trợ cả khi không đăng nhập tài khoản)
  getLocalHistory(): TvHistory[] {
    try {
      const raw = localStorage.getItem(LOCAL_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  saveLocalHistory(entry: TvHistory) {
    try {
      const current = this.getLocalHistory();
      const updated = [
        entry,
        ...current.filter((item) => item.movieId !== entry.movieId || item.episode !== entry.episode),
      ].slice(0, 50); // Giữ tối đa 50 mục xem gần nhất
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  },
  removeLocalHistory(movieId: string) {
    try {
      const current = this.getLocalHistory();
      const updated = current.filter((item) => item.movieId !== movieId);
      localStorage.setItem(LOCAL_HISTORY_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  },
  clearLocalHistory() {
    try {
      localStorage.removeItem(LOCAL_HISTORY_KEY);
    } catch {
      // ignore
    }
  },
  clearCache() {
    try {
      const keep = new Set([REFRESH_TOKEN_KEY, ACCESS_TOKEN_KEY, SETTINGS_KEY, LOCAL_WATCHLIST_KEY, LOCAL_HISTORY_KEY]);
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && !keep.has(k)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore
    }
  },

  // Local Watchlist
  getLocalWatchlist(): TvWatchlistEntry[] {
    try {
      const raw = localStorage.getItem(LOCAL_WATCHLIST_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  addLocalWatchlist(entry: TvWatchlistEntry) {
    try {
      const current = this.getLocalWatchlist();
      const exists = current.some((item) => item.movieId === entry.movieId);
      if (!exists) {
        localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify([entry, ...current]));
      }
    } catch {
      // ignore
    }
  },
  removeLocalWatchlist(movieId: string) {
    try {
      const current = this.getLocalWatchlist();
      const updated = current.filter((item) => item.movieId !== movieId);
      localStorage.setItem(LOCAL_WATCHLIST_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  },

  // Cài đặt ứng dụng TV
  getSettings(): TvSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return defaultTvSettings;
      return { ...defaultTvSettings, ...JSON.parse(raw) };
    } catch {
      return defaultTvSettings;
    }
  },
  saveSettings(settings: Partial<TvSettings>) {
    try {
      const updated = { ...this.getSettings(), ...settings };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
      return updated;
    } catch {
      return defaultTvSettings;
    }
  },
};

