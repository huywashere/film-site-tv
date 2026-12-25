import type { HeroFeature, HomeSection, MovieSummary, TvDetail, TvServer, TvUser, TvHistory } from '@netphim/tv-contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FeedError, FeedSkeleton } from './components/feed-state';
import { Hero } from './components/hero';
import { pickHeroes } from './data/hero-banners';
import { MovieRail } from './components/movie-rail';
import { TvPlayer } from './components/player/tv-player';
import { TopNavigation } from './components/top-navigation';
import { MovieDetail } from './components/movie-detail';
import { CatalogPanel } from './components/catalog-panel';
import { AccountPanel } from './components/account-panel';
import { SettingsPanel } from './components/settings-panel';
import { TvDialog } from './components/tv-dialog';
import { playbackForServer } from './data/movie-provider';
import { tvClient, setTvAccessToken } from './data/tv-client';
import { getSmartDetail } from './data/direct-movie-provider';
import { onNativePlayerResult, playNatively } from './data/native-player';
import { tvStorage } from './data/tv-storage';
import { useHomeFeed } from './hooks/use-home-feed';
import { useRemoteNavigation } from './hooks/use-remote-navigation';
import type { TvPlaybackItem } from './types/playback';

type Panel = {title: string; kind: string; search?: boolean; initialQuery?: string; items?: MovieSummary[]; removable?: boolean; removeKind?: 'history' | 'watchlist'};
export function App() {
  const feed = useHomeFeed();
  const [detail, setDetail] = useState<TvDetail | null>(null);
  const [playbackItem, setPlaybackItem] = useState<TvPlaybackItem | null>(null);
  const [episodeIndex, setEpisodeIndex] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [account, setAccount] = useState(false);
  const [settings, setSettings] = useState(false);
  const [user, setUser] = useState<TvUser | null>(null);
  const [history, setHistory] = useState<TvHistory[]>(() => tvStorage.getLocalHistory());
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const requestRef = useRef<AbortController | null>(null);
  const lastFocus = useRef<string | null>(null);
  const activeDetail = useRef<TvDetail | null>(null);
  const refreshToken = useRef<string | undefined>(undefined);
  const overlay = Boolean(detail || panel || account || settings || loading);
  useRemoteNavigation(feed.status !== 'loading', overlay ? 'dialog' : playbackItem ? 'player' : 'home');

  const syncAccount = useCallback(async () => {
    const me = await tvClient.getMe();
    setUser(me);
    const serverEntries = await tvClient.getHistory().catch(() => []);
    const localEntries = tvStorage.getLocalHistory();
    const merged = Array.isArray(serverEntries) && serverEntries.length ? serverEntries : localEntries;
    setHistory(merged);
  }, []);

  useEffect(() => {
    let active = true;
    const storedRefresh = tvStorage.getRefreshToken();
    if (storedRefresh) {
      refreshToken.current = storedRefresh;
      tvClient.refreshSession(storedRefresh).then(tokens => {
        if (!active) return;
        refreshToken.current = tokens.refreshToken;
        tvStorage.setRefreshToken(tokens.refreshToken);
        setTvAccessToken(tokens.accessToken);
        void syncAccount();
      }).catch(() => {
        if (!active) return;
        refreshToken.current = undefined;
        tvStorage.clearTokens();
        setTvAccessToken();
      });
    } else {
      void tvClient.getMe().then(async me => {
        if (!active) return;
        setUser(me);
        const entries = await tvClient.getHistory();
        if (active && Array.isArray(entries)) setHistory(entries);
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [syncAccount]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 6000);
    return () => window.clearTimeout(timer);
  }, [message]);
  useEffect(() => {
    const onOffline = () => setMessage('Đã mất kết nối Internet. Vui lòng kiểm tra Wi-Fi.');
    const onOnline = () => setMessage('Đã khôi phục kết nối Internet.');
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!refreshToken.current) return;
      void tvClient.refreshSession(refreshToken.current).then(tokens => {
        refreshToken.current = tokens.refreshToken;
        tvStorage.setRefreshToken(tokens.refreshToken);
        setTvAccessToken(tokens.accessToken);
      }).catch(() => {
        refreshToken.current = undefined;
        tvStorage.clearTokens();
        setTvAccessToken();
        setUser(null);
        setHistory(tvStorage.getLocalHistory());
        setMessage('Phiên đăng nhập đã hết hạn. Hãy ghép lại tài khoản.');
      });
    }, 10 * 60_000);
    return () => { window.clearInterval(timer); requestRef.current?.abort(); };
  }, []);
  const authenticated = useCallback((token: string) => {
    refreshToken.current = token;
    tvStorage.setRefreshToken(token);
    void syncAccount().then(() => { setAccount(false); setMessage('Đã đồng bộ tài khoản FlexPhim'); }).catch(() => setMessage('Chưa tải được tài khoản. Hãy thử lại.'));
  }, [syncAccount]);
  const rememberFocus = () => { lastFocus.current = (document.activeElement as HTMLElement | null)?.dataset.focusId || null; };
  const restoreFocus = () => { window.setTimeout(() => { if (lastFocus.current) document.querySelector<HTMLElement>(`[data-focus-id="${CSS.escape(lastFocus.current)}"]`)?.focus(); }, 0); };
  const play = (movie: TvDetail, server: TvServer, index?: number) => {
    try {
      const saved = history.find(entry => entry.movieId === movie.id && (!entry.serverName || entry.serverName === server.label));
      const resumedIndex = saved ? server.episodes.findIndex(episode => episode.key === saved.episode) : -1;
      const selected = index ?? (resumedIndex >= 0 ? resumedIndex : 0);
      const resumeSeconds = selected === resumedIndex ? saved?.progress || 0 : 0;
      const item = playbackForServer(movie, server, resumeSeconds);
      activeDetail.current = movie;
      // m3u8 episodes play in the Android app's ExoPlayer; the screen behind
      // stays as it was for when the viewer comes back.
      if (playNatively(item, selected, resumeSeconds)) {
        nativeItem.current = item;
        rememberFocus();
        return;
      }
      setPlaybackItem(item);
      setEpisodeIndex(selected); setDetail(null); setPanel(null);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không mở được nguồn phim'); }
  };
  const openMovie = async (movie: MovieSummary, autoPlay = false) => {
    rememberFocus(); requestRef.current?.abort();
    const controller = new AbortController(); requestRef.current = controller; setLoading(true);
    try {
      const data = await getSmartDetail(movie.slug, controller.signal);
      if (controller.signal.aborted) return;
      if (!Array.isArray(data.servers)) throw new Error('Dữ liệu nguồn phát không hợp lệ');
      activeDetail.current = data;
      if (autoPlay && data.servers[0]) play(data, data.servers[0]);
      else { setDetail(data); setPanel(null); }
    } catch (error) { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Không tải được phim'); }
    finally { if (!controller.signal.aborted) setLoading(false); }
  };
  const saveProgressFor = useCallback((item: TvPlaybackItem, progress: number, duration: number, episode: string) => {
    if (!Number.isFinite(progress) || !Number.isFinite(duration) || duration <= 0 || progress <= 0) return;
    const movieThumb = item.posterUrl?.startsWith('https://') ? item.posterUrl : undefined;
    const data = {
      movieId: item.id,
      movieTitle: item.title,
      movieThumb,
      episode,
      progress: Math.floor(progress),
      duration: Math.floor(duration),
      serverName: item.serverLabel,
    };
    tvStorage.saveLocalHistory(data);
    setHistory(previous => [data, ...previous.filter(entry => entry.movieId !== data.movieId || entry.episode !== episode)]);
    if (user) {
      void tvClient.saveHistory(data).catch(() => {});
    }
  }, [user]);
  const saveProgress = useCallback((progress: number, duration: number, episode: string) => {
    if (playbackItem) saveProgressFor(playbackItem, progress, duration, episode);
  }, [playbackItem, saveProgressFor]);

  // The Android app's ExoPlayer reports back when it closes: keep the watch
  // history, and if the stream would not play natively, open the same
  // episode in the web player instead.
  const nativeItem = useRef<TvPlaybackItem | null>(null);
  useEffect(() => onNativePlayerResult(result => {
    const item = nativeItem.current;
    if (!item || item.id !== result.movieId) return;
    saveProgressFor(item, result.positionMs / 1000, result.durationMs / 1000, result.episodeKey);
    if (result.fallback) {
      setPlaybackItem({...item, resumeSeconds: result.positionMs / 1000});
      setEpisodeIndex(result.episodeIndex);
      setDetail(null); setPanel(null);
    } else {
      restoreFocus();
    }
    nativeItem.current = null;
  }), [saveProgressFor]);
  const action = async (label: string) => {
    rememberFocus();
    const kinds: Record<string, string> = {'Phim bộ': 'series', 'Phim lẻ': 'single', 'Hoạt hình': 'anime', 'Mới cập nhật': 'latest', 'Vietsub': 'latest'};
    if (label === 'Trang chủ') { setPanel(null); return; }
    if (label === 'Chi tiết' && feed.status === 'ready') { void openMovie(feed.data.hero); return; }
    if (label === 'Tìm kiếm' || kinds[label]) {
      setPanel({title: label, kind: kinds[label] || 'latest', search: label === 'Tìm kiếm', initialQuery: label === 'Vietsub' ? 'vietsub' : undefined});
      return;
    }
    if (label === 'Tài khoản' || label === 'Thiết bị') { setAccount(true); return; }
    if (label === 'Cài đặt') { setSettings(true); return; }
    setLoading(true);
    try {
      if (label === 'Xem sau') {
        const entries = user ? await tvClient.getWatchlist().catch(() => tvStorage.getLocalWatchlist()) : tvStorage.getLocalWatchlist();
        const items: MovieSummary[] = entries.flatMap(entry => entry.movie ? [{id: entry.movieId, slug: entry.movieId, title: entry.movie.title, poster: {src: entry.movie.posterUrl || entry.movie.thumbUrl || '', alt: entry.movie.title}}] : []);
        setPanel({title: 'Xem sau', kind: 'latest', items, removable: true, removeKind: 'watchlist'});
      } else {
        const entries = user ? await tvClient.getHistory().catch(() => tvStorage.getLocalHistory()) : tvStorage.getLocalHistory();
        setHistory(entries);
        const items: MovieSummary[] = entries.filter((entry, index) => entries.findIndex(other => other.movieId === entry.movieId) === index).map(entry => ({id: entry.movieId, slug: entry.movieId, title: entry.movieTitle, poster: {src: entry.movieThumb || '', alt: entry.movieTitle}, progressPercent: entry.duration > 0 ? Math.min(100, entry.progress / entry.duration * 100) : 0}));
        setPanel({title: 'Lịch sử xem', kind: 'latest', items, removable: true, removeKind: 'history'});
      }
    } catch { setMessage('Không tải được thư viện của bạn'); } finally { setLoading(false); }
  };
  const closePlayback = () => { setPlaybackItem(null); restoreFocus(); };
  const closeDetail = () => { setDetail(null); restoreFocus(); };
  if (feed.status === 'loading') return <FeedSkeleton />;
  if (feed.status === 'error') return <FeedError message={feed.message} />;
  const continued = history.filter((entry, index) => entry.duration > 0 && entry.progress > 0 && entry.progress / entry.duration < .95 && history.findIndex(other => other.movieId === entry.movieId) === index).map(entry => ({id: entry.movieId, slug: entry.movieId, title: entry.movieTitle, poster: {src: entry.movieThumb || '', alt: entry.movieTitle}, progressPercent: Math.min(100, entry.progress / entry.duration * 100)}));
  const sections: HomeSection[] = continued.length ? [{id: 'continue-watching', title: 'Tiếp tục xem', variant: 'continue', items: continued}, ...feed.data.sections] : feed.data.sections;
  return <div className="tv-app">
    <div inert={overlay || Boolean(playbackItem)}>
      <TopNavigation onAction={label => void action(label)} />
      <main><Hero heroes={pickHeroes(feed.data.hero, feed.data.heroes, feed.data.sections.find(section => section.variant === 'top10')?.items as HeroFeature[] | undefined)} onOpen={movie => void openMovie(movie)} onPlay={movie => void openMovie(movie, true)} />
        <div className="rails">{sections.map((section, index) => <MovieRail key={section.id} section={section} rowIndex={index} onSelect={movie => void openMovie(movie)} />)}</div>
      </main>
    </div>
    {playbackItem && <div inert={overlay}><TvPlayer key={`${playbackItem.id}:${playbackItem.serverId}:${episodeIndex}`} item={playbackItem} initialEpisodeIndex={episodeIndex} onClose={closePlayback} onSources={() => { if (activeDetail.current) setDetail(activeDetail.current); }} onProgress={saveProgress} /></div>}
    {panel && !loading && <CatalogPanel key={panel.title} {...panel} initialItems={panel.items} onClose={() => { setPanel(null); restoreFocus(); }} onSelect={movie => void openMovie(movie)} onRemove={panel.removable ? (movieId) => {
      if (panel.removeKind === 'watchlist') {
        tvStorage.removeLocalWatchlist(movieId);
        if (user) void tvClient.removeWatchlist?.(movieId).catch(() => {});
      } else {
        tvStorage.removeLocalHistory(movieId);
        if (user) void tvClient.removeHistory?.(movieId).catch(() => {});
      }
      setPanel(prev => prev ? { ...prev, items: (prev.items || []).filter(m => m.id !== movieId) } : null);
      setMessage('Đã xóa khỏi danh sách');
    } : undefined} />}
    {detail && !loading && (
      <MovieDetail
        movie={detail}
        historyEntry={history.find(entry => entry.movieId === detail.id)}
        onClose={closeDetail}
        onPlay={(server, index) => play(detail, server, index)}
        onSave={() => {
          tvStorage.addLocalWatchlist({ movieId: detail.id, movie: { id: detail.id, title: detail.title, posterUrl: detail.poster.src } });
          if (user) {
            void tvClient.addWatchlist(detail).then(() => setMessage('Đã thêm vào xem sau')).catch(() => setMessage('Đã lưu xem sau vào TV'));
          } else {
            setMessage('Đã lưu vào danh sách xem sau của TV');
          }
        }}
        onSelectMovie={(movie) => void openMovie(movie)}
        onSelectPerson={(name, role) => {
          setDetail(null);
          setPanel({
            title: role === 'director' ? `Đạo diễn: ${name}` : `Diễn viên: ${name}`,
            kind: 'latest',
            search: true,
            initialQuery: name,
          });
        }}
      />
    )}
    {account && <AccountPanel user={user} onAuthenticated={authenticated} onClose={() => { setAccount(false); restoreFocus(); }} onLogout={() => {
      tvStorage.clearTokens();
      void tvClient.logout().then(() => { setTvAccessToken(); refreshToken.current = undefined; setUser(null); setHistory(tvStorage.getLocalHistory()); setAccount(false); setMessage('Đã đăng xuất TV'); }).catch(() => setMessage('Chưa đăng xuất được. Hãy thử lại.'));
    }} />}
    {settings && <SettingsPanel onClose={() => { setSettings(false); restoreFocus(); }} />}
    {loading && <TvDialog title="Đang tải phim" onClose={() => { requestRef.current?.abort(); setLoading(false); restoreFocus(); }}><p role="status">Đang lấy dữ liệu và các nguồn phát...</p></TvDialog>}
    {message && <div className="tv-toast" role="status">{message}</div>}
    {feed.source === 'demo' && <div className="demo-notice">Dữ liệu giao diện mẫu • Chưa kết nối dịch vụ phim</div>}
  </div>;
}
