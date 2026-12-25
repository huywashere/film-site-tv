import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowLeft,
  FastForward,
  Gear,
  Pause,
  Play,
  Queue,
  Subtitles,
} from "@phosphor-icons/react";
import Hls from "hls.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPngFragmentLoader } from "./png-fragment-loader";
import { tvStorage } from "../../data/tv-storage";
import type { TvPlaybackItem } from "../../types/playback";

export type TvAudioTrackInfo = {
  id: number;
  name: string;
  language?: string;
  channels?: string;
  isDefault?: boolean;
  badge?: string;
};

type ExtendedMediaPlaylist = {
  id?: number;
  name?: string;
  lang?: string;
  channels?: string | number;
  default?: boolean;
};

type NativeAudioTrack = {
  id?: string | number;
  label?: string;
  name?: string;
  language?: string;
  lang?: string;
  enabled?: boolean;
};

type NativeAudioTrackList = {
  length: number;
  [index: number]: NativeAudioTrack;
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
};

type HTMLVideoElementWithAudio = HTMLVideoElement & {
  audioTracks?: NativeAudioTrackList;
};

// Helper: Normalize audio track label for TV 10-foot UI
export function normalizeAudioTrackLabel(track: {
  id: number;
  name?: string;
  lang?: string;
  language?: string;
  channels?: number | string;
  default?: boolean;
  isDefault?: boolean;
}): TvAudioTrackInfo {
  const lang = (track.lang || track.language || '').toLowerCase();
  const rawName = (track.name || '').trim();
  const lower = rawName.toLowerCase();

  let name = rawName || 'Âm thanh mặc định';
  let badge: string | undefined;

  const isViet = lang === 'vi' || lower.includes('viet') || lower.includes('thuyet') || lower.includes('thuyết');
  const isEnglish = lang === 'en' || lower.includes('eng');
  const isJapanese = lang === 'ja' || lower.includes('japan') || lower.includes('nhật') || /\bnhat\b/i.test(lower);
  const isKorean = lang === 'ko' || lower.includes('korea') || lower.includes('hàn') || /\bhan\b/i.test(lower);
  const isChinese = lang === 'zh' || lower.includes('china') || lower.includes('chinese') || lower.includes('trung');
  const isOriginal = lower.includes('original') || lower.includes('gốc') || lower.includes('nguyên bản');

  if (isViet) {
    if (lower.includes('long tieng') || lower.includes('lồng tiếng')) {
      name = 'Tiếng Việt (Lồng tiếng)';
    } else if (lower.includes('thuyet minh') || lower.includes('thuyết minh')) {
      name = 'Tiếng Việt (Thuyết minh)';
    } else {
      name = 'Tiếng Việt (Bản dịch)';
    }
    badge = 'VIET';
  } else if (isEnglish) {
    name = 'Tiếng Anh (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (isJapanese) {
    name = 'Tiếng Nhật (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (isKorean) {
    name = 'Tiếng Hàn (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (isChinese) {
    name = 'Tiếng Trung (Bản gốc)';
    badge = 'ORIGINAL';
  } else if (isOriginal) {
    name = 'Âm thanh gốc (Nguyên bản)';
    badge = 'ORIGINAL';
  }

  const rawChannels = track.channels ? String(track.channels) : undefined;
  const channelsStr = rawChannels
    ? rawChannels === '6'
      ? '5.1 Vòm'
      : rawChannels === '2'
      ? 'Stereo 2.0'
      : `${rawChannels} Kênh`
    : lower.includes('5.1') || lower.includes('dolby') || lower.includes('vòm')
    ? '5.1 Vòm'
    : lower.includes('stereo')
    ? 'Stereo 2.0'
    : undefined;

  return {
    id: track.id,
    name,
    language: track.lang || track.language,
    channels: channelsStr,
    isDefault: Boolean(track.default ?? track.isDefault),
    badge,
  };
}

type TvPlayerProps = {
  item: TvPlaybackItem;
  initialEpisodeIndex?: number;
  onClose: () => void;
  onSources?: () => void;
  onProgress?: (progress: number, duration: number, episode: string) => void;
};

const OSD_TIMEOUT_MS = 4000;
const SKIP_INTRO_TARGET_SEC = 90;

export function TvPlayer({ item, initialEpisodeIndex = 0, onClose, onSources, onProgress }: TvPlayerProps) {
  const [currentEpIndex, setCurrentEpIndex] = useState(initialEpisodeIndex);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isBuffering, setIsBuffering] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [isOsdVisible, setIsOsdVisible] = useState(true);
  const [centerPulse, setCenterPulse] = useState<"play" | "pause" | null>(null);
  const [seekFeedback, setSeekFeedback] = useState<{
    direction: "forward" | "rewind";
    time: number;
    seconds: number;
  } | null>(null);
  const [showNextPip, setShowNextPip] = useState(false);
  const [pipCountdown, setPipCountdown] = useState(10);
  const [showDrawer, setShowDrawer] = useState(false);
  const [playbackError, setPlaybackError] = useState('');
  const [retry, setRetry] = useState(0);
  const [showTracks, setShowTracks] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [availableAudioTracks, setAvailableAudioTracks] = useState<TvAudioTrackInfo[]>([
    {
      id: 0,
      name: 'Âm thanh gốc (Mặc định)',
      channels: 'Stereo',
      isDefault: true,
      badge: 'Không có audio phụ',
    },
  ]);
  const [currentAudioTrackId, setCurrentAudioTrackId] = useState<number>(0);
  const [selectedSubtitleIndex, setSelectedSubtitleIndex] = useState<number>(0);

  // Cài đặt nâng cao theo tiêu chuẩn Netflix & Apple TV
  const [aspectRatio, setAspectRatio] = useState<'contain' | 'cover' | 'fill'>(
    () => tvStorage.getSettings().aspectRatio,
  );
  const [subtitleSize, setSubtitleSize] = useState<'small' | 'medium' | 'large'>(
    () => tvStorage.getSettings().subtitleSize,
  );
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [availableLevels, setAvailableLevels] = useState<Array<{ id: number; height: number; bitrate: number }>>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1); // -1 là Auto ABR

  const progressCallback = useRef(onProgress);
  useEffect(() => { progressCallback.current = onProgress; }, [onProgress]);
  // The parent passes a new "change source" function on every render (e.g.
  // each time watch progress is saved). Reading it through a ref keeps the
  // stream from being torn down and reloaded from the start each time.
  const sourcesCallback = useRef(onSources);
  useEffect(() => { sourcesCallback.current = onSources; }, [onSources]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const osdTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const seekTimerRef = useRef<number | null>(null);
  const pipTimerRef = useRef<number | null>(null);
  const pipDismissedRef = useRef(false);

  const currentEpisode = item.episodes[currentEpIndex] ?? item.episodes[0];
  const nextEpisode = item.episodes[currentEpIndex + 1];

  // Helper: Format seconds to mm:ss or hh:mm:ss
  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || secs < 0) return "00:00";
    const total = Math.floor(secs);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) {
      return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    }
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  // Show OSD briefly and auto-schedule hide
  const triggerOsd = useCallback(() => {
    setIsOsdVisible(true);
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    osdTimerRef.current = window.setTimeout(() => {
      setIsOsdVisible(false);
    }, OSD_TIMEOUT_MS);
  }, []);

  // Initialize HLS & Video Stream
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentEpisode?.sourceUrl || currentEpisode.sourceKind === 'embed') return;
    setPlaybackError('');
    let recoveries = 0;

    setIsBuffering(true);
    setCurrentTime(0);
    pipDismissedRef.current = false;
    setShowNextPip(false);
    setPipCountdown(10);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    // Reset audio tracks & subtitles for current episode
    setSelectedSubtitleIndex((currentEpisode.subtitles && currentEpisode.subtitles.length > 0) ? 0 : -1);

    const updateTracksFromHls = (hlsInstance: Hls) => {
      const tracks = hlsInstance.audioTracks;
      if (tracks && tracks.length > 1) {
        const mapped = tracks.map((t, idx) => {
          const extTrack = t as unknown as ExtendedMediaPlaylist;
          const trackId = typeof extTrack.id === 'number' ? extTrack.id : idx;
          return normalizeAudioTrackLabel({
            id: trackId,
            name: extTrack.name,
            lang: extTrack.lang,
            channels: extTrack.channels,
            default: extTrack.default,
          });
        });
        setAvailableAudioTracks(mapped);
        if (typeof hlsInstance.audioTrack === 'number' && hlsInstance.audioTrack >= 0) {
          setCurrentAudioTrackId(hlsInstance.audioTrack);
        } else {
          const defIdx = tracks.findIndex((t) => t.default);
          const defaultTrack = defIdx >= 0 ? tracks[defIdx] : undefined;
          const firstTrack = tracks[0];
          const activeTrackId = defaultTrack
            ? (typeof defaultTrack.id === 'number' ? defaultTrack.id : defIdx)
            : (firstTrack && typeof firstTrack.id === 'number' ? firstTrack.id : 0);
          setCurrentAudioTrackId(activeTrackId);
        }
      } else if (tracks && tracks.length === 1 && tracks[0]) {
        const extTrack = tracks[0] as unknown as ExtendedMediaPlaylist;
        const trackId = typeof extTrack.id === 'number' ? extTrack.id : 0;
        const single = normalizeAudioTrackLabel({
          id: trackId,
          name: extTrack.name,
          lang: extTrack.lang,
          channels: extTrack.channels,
          default: extTrack.default,
        });
        single.badge = 'Không có audio phụ';
        setAvailableAudioTracks([single]);
        setCurrentAudioTrackId(single.id);
      } else {
        // 0 tracks: muxed single stream fallback
        setAvailableAudioTracks([
          {
            id: 0,
            name: 'Âm thanh gốc (Mặc định)',
            channels: 'Stereo',
            isDefault: true,
            badge: 'Không có audio phụ',
          },
        ]);
        setCurrentAudioTrackId(0);
      }
    };

    let nativeChangeHandler: (() => void) | null = null;
    let nativeLoadedHandler: (() => void) | null = null;

    if (currentEpisode.sourceKind !== 'file' && Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        maxBufferSize: 60 * 1000 * 1000,
        startFragPrefetch: true,
        progressive: true,
        lowLatencyMode: false,
        abrBandWidthFactor: 0.95,
        abrBandWidthUpFactor: 0.85,
        // Start from a realistic home-broadband guess instead of the lowest
        // quality, and never fetch more pixels than the screen shows (a 720p
        // TV box decoding 1080p is the usual cause of stutter).
        abrEwmaDefaultEstimate: 5_000_000,
        capLevelToPlayerSize: true,
        // Ride out a slow or missing segment instead of stopping the film.
        fragLoadingMaxRetry: 4,
        manifestLoadingMaxRetry: 3,
        levelLoadingMaxRetry: 4,
        backBufferLength: 30,
        // VSMov and TikTok-hosted streams wrap each segment in a PNG.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        fLoader: createPngFragmentLoader(Hls.DefaultConfig.loader) as any,
      });

      hlsRef.current = hls;
      hls.loadSource(currentEpisode.sourceUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        if (data && Array.isArray(data.levels) && data.levels.length > 0) {
          setAvailableLevels(
            data.levels.map((lvl, idx) => ({ id: idx, height: lvl.height, bitrate: lvl.bitrate })),
          );
        }
        updateTracksFromHls(hls);
        video.play().catch(() => setIsPlaying(false));
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
        updateTracksFromHls(hls);
      });

      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_event, data) => {
        if (data && typeof data.id === 'number') {
          setCurrentAudioTrackId(data.id);
        }
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (++recoveries > 1) {
            // Auto failover nếu có callback chọn nguồn khác
            if (sourcesCallback.current) {
              setPlaybackError('Nguồn phát bị gián đoạn. Đang mở danh sách nguồn thay thế...');
              window.setTimeout(() => sourcesCallback.current?.(), 1200);
            } else {
              setPlaybackError('Nguồn phát đang gián đoạn. Hãy thử lại hoặc chọn nguồn khác.');
            }
            setIsBuffering(false);
            hls.destroy();
            return;
          }
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              hls.destroy();
              break;
          }
        }
      });
    } else if (currentEpisode.sourceKind === 'file' || video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = currentEpisode.sourceUrl;
      const videoWithAudio = video as HTMLVideoElementWithAudio;

      const updateTracksFromNativeVideo = () => {
        const nativeTracks = videoWithAudio.audioTracks;
        if (nativeTracks && nativeTracks.length > 1) {
          const mapped: TvAudioTrackInfo[] = [];
          let activeId = 0;
          for (let i = 0; i < nativeTracks.length; i++) {
            const t = nativeTracks[i];
            if (!t) continue;
            const normalized = normalizeAudioTrackLabel({
              id: i,
              name: t.label || t.name,
              lang: t.language || t.lang,
              default: Boolean(t.enabled),
            });
            if (t.enabled) activeId = i;
            mapped.push(normalized);
          }
          setAvailableAudioTracks(mapped);
          setCurrentAudioTrackId(activeId);
        } else if (nativeTracks && nativeTracks.length === 1 && nativeTracks[0]) {
          const t = nativeTracks[0];
          const single = normalizeAudioTrackLabel({
            id: 0,
            name: t.label || t.name,
            lang: t.language || t.lang,
            default: true,
          });
          single.badge = 'Không có audio phụ';
          setAvailableAudioTracks([single]);
          setCurrentAudioTrackId(0);
        } else {
          setAvailableAudioTracks([
            {
              id: 0,
              name: 'Âm thanh gốc (Mặc định)',
              channels: 'Stereo',
              isDefault: true,
              badge: 'Không có audio phụ',
            },
          ]);
          setCurrentAudioTrackId(0);
        }
      };

      nativeLoadedHandler = updateTracksFromNativeVideo;
      video.addEventListener('loadedmetadata', nativeLoadedHandler);

      const nativeAudioTracks = videoWithAudio.audioTracks;
      if (nativeAudioTracks) {
        nativeChangeHandler = updateTracksFromNativeVideo;
        nativeAudioTracks.addEventListener?.('change', nativeChangeHandler);
        nativeAudioTracks.addEventListener?.('addtrack', nativeChangeHandler);
      }
      updateTracksFromNativeVideo();
      video.play().catch(() => setIsPlaying(false));
    } else {
      setPlaybackError('Thiết bị chưa hỗ trợ định dạng này. Hãy chọn nguồn khác.');
      setIsBuffering(false);
    }

    triggerOsd();

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      if (nativeLoadedHandler) {
        video.removeEventListener('loadedmetadata', nativeLoadedHandler);
      }
      const nativeAudioTracks = (video as HTMLVideoElementWithAudio).audioTracks;
      if (nativeAudioTracks && nativeChangeHandler) {
        nativeAudioTracks.removeEventListener?.('change', nativeChangeHandler);
        nativeAudioTracks.removeEventListener?.('addtrack', nativeChangeHandler);
      }
    };
  }, [currentEpisode, triggerOsd, retry]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !currentEpisode || currentEpisode.sourceKind === 'embed') return;
    const save = () => { if (video.currentTime > 0 && Number.isFinite(video.duration)) progressCallback.current?.(video.currentTime, video.duration, currentEpisode.key || String(currentEpIndex + 1)); };
    const resume = () => { if (item.resumeSeconds && currentEpIndex === initialEpisodeIndex && Number.isFinite(video.duration)) video.currentTime = Math.max(0, Math.min(item.resumeSeconds, video.duration - 1)); };
    const failed = () => { setPlaybackError('Không tải được video. Hãy thử lại hoặc chọn nguồn khác.'); setIsBuffering(false); };
    video.addEventListener('loadedmetadata', resume);
    video.addEventListener('pause', save);
    video.addEventListener('ended', save);
    video.addEventListener('error', failed);
    const interval = window.setInterval(save, 30_000);
    return () => { save(); window.clearInterval(interval); video.removeEventListener('loadedmetadata', resume); video.removeEventListener('pause', save); video.removeEventListener('ended', save); video.removeEventListener('error', failed); };
  }, [currentEpisode, currentEpIndex, item.resumeSeconds, initialEpisodeIndex]);

  useEffect(() => () => {
    if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
  }, []);

  // Video event handlers
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const onPlay = () => {
      setIsPlaying(true);
      triggerOsd();
    };
    const onPause = () => {
      setIsPlaying(false);
      setIsOsdVisible(true);
      if (osdTimerRef.current) window.clearTimeout(osdTimerRef.current);
    };
    const onWaiting = () => setIsBuffering(true);
    const onPlaying = () => setIsBuffering(false);
    const onDurationChange = () => setDuration(video.duration);

    const onTimeUpdate = () => {
      const cur = video.currentTime;
      const dur = video.duration;
      // timeupdate fires about four times a second; re-rendering the whole
      // player that often made clicks and remote presses lag on TV boxes.
      // The clock only shows whole seconds, so update once per second.
      setCurrentTime((previous) => (Math.floor(previous) === Math.floor(cur) ? previous : cur));

      // Buffer percentage calculation
      if (video.buffered.length > 0 && dur > 0) {
        for (let i = 0; i < video.buffered.length; i++) {
          if (video.buffered.start(i) <= cur && cur <= video.buffered.end(i)) {
            const percent = Math.round((video.buffered.end(i) / dur) * 200) / 2;
            setBufferedPercent((previous) => (previous === percent ? previous : percent));
            break;
          }
        }
      }

      // Next Episode PIP Trigger (last 35s of video)
      if (
        nextEpisode &&
        dur > 60 &&
        dur - cur <= 35 &&
        !pipDismissedRef.current &&
        !showNextPip
      ) {
        setShowNextPip(true);
      }
    };

    const onEnded = () => {
      if (nextEpisode) {
        setCurrentEpIndex((prev) => prev + 1);
      }
    };

    video.addEventListener("play", onPlay);
    video.addEventListener("pause", onPause);
    video.addEventListener("waiting", onWaiting);
    video.addEventListener("playing", onPlaying);
    video.addEventListener("durationchange", onDurationChange);
    video.addEventListener("timeupdate", onTimeUpdate);
    video.addEventListener("ended", onEnded);

    return () => {
      video.removeEventListener("play", onPlay);
      video.removeEventListener("pause", onPause);
      video.removeEventListener("waiting", onWaiting);
      video.removeEventListener("playing", onPlaying);
      video.removeEventListener("durationchange", onDurationChange);
      video.removeEventListener("timeupdate", onTimeUpdate);
      video.removeEventListener("ended", onEnded);
    };
  }, [nextEpisode, showNextPip, triggerOsd]);

  // PIP Countdown timer
  useEffect(() => {
    if (!showNextPip) return;

    pipTimerRef.current = window.setInterval(() => {
      setPipCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(pipTimerRef.current!);
          if (nextEpisode) {
            setCurrentEpIndex((ep) => ep + 1);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (pipTimerRef.current) window.clearInterval(pipTimerRef.current);
    };
  }, [showNextPip, nextEpisode]);

  // Action: Toggle Play / Pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().catch(() => {});
      setCenterPulse("play");
    } else {
      video.pause();
      setCenterPulse("pause");
    }

    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => {
      setCenterPulse(null);
    }, 600);

    triggerOsd();
  }, [triggerOsd]);

  // Action: Seek relative seconds. Presses in quick succession add up, and the
  // label shows the total ("+30s"), as on the big streaming apps.
  const seekTotalRef = useRef(0);
  const seekRelative = useCallback(
    (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;

      const newTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
      video.currentTime = newTime;
      setCurrentTime(newTime);

      const sameDirection = Math.sign(seekTotalRef.current) === Math.sign(seconds);
      seekTotalRef.current = (sameDirection ? seekTotalRef.current : 0) + seconds;
      setSeekFeedback({
        direction: seekTotalRef.current > 0 ? "forward" : "rewind",
        time: newTime,
        seconds: Math.abs(seekTotalRef.current),
      });

      if (seekTimerRef.current) window.clearTimeout(seekTimerRef.current);
      seekTimerRef.current = window.setTimeout(() => {
        seekTotalRef.current = 0;
        setSeekFeedback(null);
      }, 1100);

      triggerOsd();
    },
    [triggerOsd],
  );

  // Action: Skip Intro
  const skipIntro = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = SKIP_INTRO_TARGET_SEC;
    setCurrentTime(SKIP_INTRO_TARGET_SEC);
    triggerOsd();
  }, [triggerOsd]);

  // Action: Switch episode
  const selectEpisode = useCallback((index: number) => {
    setCurrentEpIndex(index);
    setShowDrawer(false);
    document.querySelector<HTMLElement>('[data-focus-id="player-play"]')?.focus();
  }, []);

  // TV Remote Keydown Handling
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const key = event.key;
      if (document.querySelector('.tv-dialog')) return;
      if ((showDrawer || showNextPip || showTracks || showSettings || playbackError) && key.startsWith('Arrow')) return;

      // Handle Back / Escape
      if (
        key === "Escape" ||
        key === "Backspace" ||
        key === "BrowserBack" ||
        event.keyCode === 10009 ||
        event.keyCode === 461
      ) {
        event.preventDefault();
        event.stopPropagation();
        if (showSettings) {
          setShowSettings(false);
          document.querySelector<HTMLElement>('[data-focus-id="player-settings"]')?.focus();
          return;
        }
        if (showTracks) { setShowTracks(false); document.querySelector<HTMLElement>('[data-focus-id="player-audio"]')?.focus(); return; }
        if (showDrawer) {
          setShowDrawer(false);
          triggerOsd();
          document.querySelector<HTMLElement>('[data-focus-id="player-episodes"]')?.focus();
          return;
        }
        if (showNextPip) {
          setShowNextPip(false);
          pipDismissedRef.current = true;
          return;
        }
        onClose();
        return;
      }

      // Handle Enter / Space
      if (key === "Enter" || key === " " || key === "Select" || event.keyCode === 13) {
        const active = document.activeElement as HTMLElement | null;
        // If a button inside player is focused, let normal click fire
        if (active && active.dataset.tvFocusable === "true" && active.tagName === "BUTTON") {
          return;
        }
        // Otherwise toggle play/pause
        event.preventDefault();
        event.stopPropagation();
        togglePlay();
        return;
      }

      // Handle Arrow Up
      if (key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        if (showDrawer || showNextPip || showTracks) return;
        if (!isOsdVisible) {
          triggerOsd();
          document.querySelector<HTMLElement>("[data-focus-id='player-play']")?.focus();
        } else {
          document.querySelector<HTMLElement>("[data-focus-id='player-back']")?.focus();
        }
        return;
      }

      // Handle Arrow Down
      if (key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        if (showDrawer || showNextPip || showTracks) return;
        if (!isOsdVisible) {
          triggerOsd();
          document.querySelector<HTMLElement>("[data-focus-id='player-play']")?.focus();
        } else {
          document.querySelector<HTMLElement>("[data-focus-id='player-episodes']")?.focus();
        }
        return;
      }

      // Arrow Left / Right: seek when the controls are hidden or the progress
      // bar has focus (otherwise they move between buttons). Holding the key
      // seeks in 30s steps.
      if (key === "ArrowLeft" || key === "ArrowRight") {
        const active = document.activeElement as HTMLElement | null;
        if (showDrawer || showNextPip || showTracks) return;
        const onProgressBar = active?.dataset.focusId === "player-progress";
        if (isOsdVisible && active && active.dataset.tvFocusable === "true" && !onProgressBar) {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        const step = event.repeat ? 30 : 10;
        seekRelative(key === "ArrowRight" ? step : -step);
        // Seeking shows the controls; put focus on the progress bar so the
        // next presses keep seeking instead of moving between buttons.
        if (!onProgressBar) {
          window.requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-focus-id='player-progress']")?.focus());
        }
        return;
      }

      // Media Keys
      if (key === "MediaPlayPause") {
        event.preventDefault();
        togglePlay();
      } else if (key === "MediaPlay") {
        event.preventDefault();
        videoRef.current?.play();
      } else if (key === "MediaPause") {
        event.preventDefault();
        videoRef.current?.pause();
      } else if (key === "MediaFastForward") {
        event.preventDefault();
        seekRelative(10);
      } else if (key === "MediaRewind") {
        event.preventDefault();
        seekRelative(-10);
      }
    };

    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, [
    isOsdVisible,
    playbackError,
    showDrawer,
    showTracks,
    showSettings,
    showNextPip,
    onClose,
    togglePlay,
    seekRelative,
    triggerOsd,
  ]);

  // Focus drawer active item when drawer opens
  useEffect(() => {
    if (showDrawer) {
      window.setTimeout(() => {
        document
          .querySelector<HTMLElement>(`[data-focus-id='drawer-ep-${currentEpIndex}']`)
          ?.focus();
      }, 50);
    }
  }, [showDrawer, currentEpIndex]);

  // Focus PIP card play button when PIP card opens
  useEffect(() => {
    if (showNextPip) {
      window.setTimeout(() => {
        document.querySelector<HTMLElement>("[data-focus-id='pip-play-btn']")?.focus();
      }, 50);
    }
  }, [showNextPip]);

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  // Series have an opening worth skipping; a film's first minutes are the film.
  const canSkipIntro = item.episodes.length > 1 && currentTime >= 5 && currentTime < SKIP_INTRO_TARGET_SEC;

  const selectAudioTrack = (trackId: number) => {
    setCurrentAudioTrackId(trackId);
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackId;
    } else if (videoRef.current) {
      const videoWithAudio = videoRef.current as HTMLVideoElementWithAudio;
      const nativeTracks = videoWithAudio.audioTracks;
      if (nativeTracks) {
        for (let i = 0; i < nativeTracks.length; i++) {
          const track = nativeTracks[i];
          if (track) track.enabled = (i === trackId);
        }
      }
    }
  };

  const selectSubtitleTrack = (index: number) => {
    setSelectedSubtitleIndex(index);
    const video = videoRef.current;
    if (video?.textTracks) {
      for (let i = 0; i < video.textTracks.length; i++) {
        const textTrack = video.textTracks[i];
        if (textTrack) textTrack.mode = (i === index ? 'showing' : 'disabled');
      }
    }
  };

  const changeAspectRatio = (ratio: 'contain' | 'cover' | 'fill') => {
    setAspectRatio(ratio);
    tvStorage.saveSettings({ aspectRatio: ratio });
  };

  const changeSubtitleSize = (size: 'small' | 'medium' | 'large') => {
    setSubtitleSize(size);
    tvStorage.saveSettings({ subtitleSize: size });
  };

  const changePlaybackSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) videoRef.current.playbackRate = speed;
  };

  const changeQualityLevel = (levelIdx: number) => {
    setCurrentLevel(levelIdx);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIdx;
    }
  };

  return (
    <div className="tv-player" role="region" aria-label="Trình phát video FlexPhim TV" data-tv-focus-scope>
      {currentEpisode?.sourceKind === 'embed' && <><iframe className="tv-player__embed" src={currentEpisode.sourceUrl} title={`Player ${item.serverLabel || ''}`} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" sandbox="allow-scripts allow-same-origin allow-forms allow-presentation" allowFullScreen tabIndex={-1} /><div className="tv-embed-toolbar"><button className="secondary-button" data-tv-focusable="true" data-tv-focus-default="true" data-focus-id="embed-back" data-focus-row="0" onClick={onClose}>Quay lại</button><span>{item.serverLabel} · Player bên ngoài</span><button className="secondary-button" data-tv-focusable="true" data-focus-id="embed-sources" data-focus-row="0" onClick={onSources}>Đổi nguồn</button><button className="secondary-button" data-tv-focusable="true" data-focus-id="embed-controls" data-focus-row="0" onClick={() => document.querySelector<HTMLIFrameElement>('.tv-player__embed')?.focus()}>Điều khiển player</button></div></>}
      {playbackError && <div className="tv-player-error" role="alert" data-tv-focus-scope><h2>Chưa thể phát phim</h2><p>{playbackError}</p><button className="primary-button" data-tv-focusable="true" data-focus-id="player-retry" data-focus-row="0" onClick={() => setRetry(value => value + 1)}>Thử lại</button><button className="secondary-button" data-tv-focusable="true" data-focus-id="player-error-source" data-focus-row="0" onClick={onSources}>Đổi nguồn</button><button className="secondary-button" data-tv-focusable="true" data-focus-id="player-error-back" data-focus-row="0" onClick={onClose}>Quay lại</button></div>}
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        className={`tv-player__video tv-sub-${subtitleSize}`}
        playsInline
        onClick={togglePlay}
        style={currentEpisode?.sourceKind === 'embed' ? {display: 'none'} : {objectFit: aspectRatio}}
      >{currentEpisode?.subtitles?.map((track, index) => <track key={track.url} kind="subtitles" src={track.url} srcLang={track.language} label={track.label} default={index === 0} />)}</video>

      {/* Buffering Indicator */}
      {isBuffering && !playbackError && currentEpisode?.sourceKind !== 'embed' && (
        <div className="tv-player__buffering" aria-live="polite">
          <div className="tv-player__spinner" />
          <span className="tv-player__buffering-text">Đang tải luồng phát...</span>
        </div>
      )}

      {/* Center Pulse Play/Pause Feedback */}
      {centerPulse && (
        <div className="tv-player__center-pulse" aria-hidden="true">
          {centerPulse === "play" ? (
            <Play weight="fill" />
          ) : (
            <Pause weight="fill" />
          )}
        </div>
      )}

      {/* Seek Scrub Tooltip */}
      {/* Seek: a soft round badge on the side being sought towards, like the
          big streaming apps. Re-keyed on each press so it pops again. */}
      {seekFeedback && (
        <div
          key={`${seekFeedback.direction}-${seekFeedback.seconds}`}
          className={`tv-player__seek-tooltip tv-player__seek-tooltip--${seekFeedback.direction}`}
          aria-hidden="true"
        >
          <div className="tv-player__seek-ring">
            {seekFeedback.direction === "forward" ? (
              <ArrowClockwise weight="regular" />
            ) : (
              <ArrowCounterClockwise weight="regular" />
            )}
            <span className="tv-player__seek-seconds">{seekFeedback.seconds}</span>
          </div>
          <span className="tv-player__seek-time">{formatTime(seekFeedback.time)}</span>
        </div>
      )}

      {/* OSD (On-Screen Display) */}
      <div
        className={`tv-player__osd ${isOsdVisible ? "tv-player__osd--visible" : ""}`}
        style={currentEpisode?.sourceKind === 'embed' ? {display: 'none'} : undefined}
        onClick={(event) => {
          // The visible controls cover the picture: a click on the picture
          // itself (not a button) must still play/pause, as on the website.
          if (event.target === event.currentTarget) togglePlay();
          else triggerOsd();
        }}
      >
        {/* Top Header */}
        <header className="tv-player__header">
          <button
            type="button"
            className="tv-player__back-btn"
            aria-label="Thoát trình phát"
            data-tv-focusable="true"
            data-focus-id="player-back"
            data-focus-row="0"
            onClick={onClose}
          >
            <ArrowLeft weight="bold" />
          </button>
          <div className="tv-player__meta">
            <div className="tv-player__title-row">
              <h1 className="tv-player__movie-title">{item.title}</h1>
              {item.quality && (
                <span className="tv-player__badge">{item.quality}</span>
              )}
              <span className="tv-player__badge">{item.serverLabel || 'FlexPhim'}</span>
            </div>
            <p className="tv-player__episode-title">
              {currentEpisode?.title ?? item.originalTitle}
            </p>
          </div>
        </header>

        {/* Bottom Controls */}
        <footer className="tv-player__footer">
          {/* Progress Bar */}
          <div className="tv-player__progress-container">
            <div
              className="tv-player__progress-bar"
              role="slider"
              aria-label="Tiến độ phát"
              aria-valuemin={0}
              aria-valuemax={duration}
              aria-valuenow={currentTime}
              data-tv-focusable="true"
              tabIndex={0}
              data-focus-id="player-progress"
              data-focus-row="1"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const clickPos = (e.clientX - rect.left) / rect.width;
                if (videoRef.current && duration > 0) {
                  videoRef.current.currentTime = clickPos * duration;
                }
              }}
            >
              <div
                className="tv-player__progress-buffer"
                style={{ width: `${bufferedPercent}%` }}
              />
              <div
                className="tv-player__progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="tv-player__time-row">
              <span className="tv-player__time-current">{formatTime(currentTime)}</span>
              <span>-{formatTime(Math.max(0, duration - currentTime))}</span>
            </div>
          </div>

          {/* Action Buttons Row */}
          <div className="tv-player__controls">
            <div className="tv-player__controls-left">
              {/* Play / Pause */}
              <button
                type="button"
                className="tv-player__btn tv-player__btn--icon"
                aria-label={isPlaying ? "Tạm dừng" : "Phát tiếp"}
                data-tv-focusable="true"
                data-focus-id="player-play"
                data-tv-focus-default="true"
                data-focus-row="2"
                onClick={togglePlay}
              >
                {isPlaying ? <Pause weight="fill" /> : <Play weight="fill" />}
              </button>

              {/* Rewind 10s */}
              <button
                type="button"
                className="tv-player__btn tv-player__btn--icon"
                aria-label="Lùi 10 giây"
                data-tv-focusable="true"
                data-focus-id="player-rewind"
                data-focus-row="2"
                onClick={() => seekRelative(-10)}
              >
                <ArrowCounterClockwise weight="bold" />
              </button>

              {/* Forward 10s */}
              <button
                type="button"
                className="tv-player__btn tv-player__btn--icon"
                aria-label="Tiến 10 giây"
                data-tv-focusable="true"
                data-focus-id="player-forward"
                data-focus-row="2"
                onClick={() => seekRelative(10)}
              >
                <ArrowClockwise weight="bold" />
              </button>

              {/* Episodes Drawer Button */}
              {item.episodes.length > 1 && (
                <button
                  type="button"
                  className="tv-player__btn"
                  data-tv-focusable="true"
                  data-focus-id="player-episodes"
                  data-focus-row="2"
                  onClick={() => setShowDrawer(true)}
                >
                  <Queue weight="bold" />
                  <span>Tập phim ({currentEpIndex + 1}/{item.episodes.length})</span>
                </button>
              )}

              {/* Subtitles & Audio */}
              <button
                type="button"
                className="tv-player__btn"
                data-tv-focusable="true"
                data-focus-id="player-audio"
                data-focus-row="2"
                onClick={() => {
                  setShowTracks(true);
                  window.setTimeout(() => {
                    const activeBtn = document.querySelector<HTMLElement>(
                      `[data-focus-id="audio-track-${currentAudioTrackId}"]`,
                    );
                    if (activeBtn) {
                      activeBtn.focus();
                    } else {
                      const firstAudio = document.querySelector<HTMLElement>(
                        '[data-focus-id^="audio-track-"]',
                      );
                      if (firstAudio) {
                        firstAudio.focus();
                      } else {
                        document.querySelector<HTMLElement>('[data-focus-id="track-off"]')?.focus();
                      }
                    }
                  }, 0);
                }}
              >
                <Subtitles weight="bold" />
                <span>Âm thanh & Phụ đề</span>
              </button>

              {/* Player Settings */}
              <button
                type="button"
                className="tv-player__btn"
                data-tv-focusable="true"
                data-focus-id="player-settings"
                data-focus-row="2"
                onClick={() => {
                  setShowSettings(true);
                  window.setTimeout(() => document.querySelector<HTMLElement>('[data-focus-id="setting-ratio-contain"]')?.focus(), 0);
                }}
              >
                <Gear weight="bold" />
                <span>Cài đặt phát</span>
              </button>
            </div>

            <button className="tv-player__btn" data-tv-focusable="true" data-focus-id="player-sources" data-focus-row="2" onClick={onSources}>Nguồn phát</button>

            <div className="tv-player__controls-right">
              {/* Skip Intro */}
              {canSkipIntro && (
                <button
                  type="button"
                  className="tv-player__btn tv-player__skip-btn"
                  data-tv-focusable="true"
                  data-focus-id="player-skip-intro"
                  data-focus-row="2"
                  onClick={skipIntro}
                >
                  <FastForward weight="bold" />
                  <span>Bỏ qua giới thiệu</span>
                </button>
              )}
            </div>
          </div>
        </footer>
      </div>

      {/* Next Episode PIP Countdown Card */}
      {showNextPip && nextEpisode && (
        <div className="tv-player__next-pip" role="dialog" aria-label="Tập tiếp theo" data-tv-focus-scope>
          <div className="tv-player__next-pip-header">
            <span className="tv-player__next-pip-tag">Tập tiếp theo</span>
            <span className="tv-player__next-pip-timer">{pipCountdown}s</span>
          </div>
          <h2 className="tv-player__next-pip-title">{nextEpisode.title}</h2>
          <div className="tv-player__next-pip-actions">
            <button
              type="button"
              className="tv-player__pip-btn-play"
              data-tv-focusable="true"
              data-focus-id="pip-play-btn"
              data-focus-row="3"
              onClick={() => {
                setShowNextPip(false);
                setCurrentEpIndex((prev) => prev + 1);
              }}
            >
              <Play weight="fill" />
              <span>Xem ngay</span>
            </button>
            <button
              type="button"
              className="tv-player__pip-btn-dismiss"
              data-tv-focusable="true"
              data-focus-id="pip-dismiss-btn"
              data-focus-row="3"
              onClick={() => {
                setShowNextPip(false);
                pipDismissedRef.current = true;
              }}
            >
              <span>Hủy</span>
            </button>
          </div>
        </div>
      )}

      {/* Episodes Selector Drawer */}
      {showDrawer && (
        <>
          <div
            className="tv-player__drawer-backdrop"
            onClick={() => setShowDrawer(false)}
          />
          <div className="tv-player__drawer" role="dialog" aria-label="Danh sách tập" data-tv-focus-scope>
            <div className="tv-player__drawer-header">
              <h2 className="tv-player__drawer-title">Danh sách tập</h2>
              <span className="tv-player__drawer-hint">Nhấn Trái/Phải để chọn tập • Back để đóng</span>
            </div>
            <div className="tv-player__drawer-rail">
              {item.episodes.map((ep, idx) => {
                const isActive = idx === currentEpIndex;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    className={`tv-player__episode-card ${
                      isActive ? "tv-player__episode-card--active" : ""
                    }`}
                    data-tv-focusable="true"
                    data-focus-id={`drawer-ep-${idx}`}
                    data-focus-row="4"
                    onClick={() => selectEpisode(idx)}
                  >
                    <div className="tv-player__ep-thumb">
                      <img
                        src={ep.thumbnailUrl ?? item.posterUrl}
                        alt={ep.title}
                        loading="lazy"
                      />
                      {isActive && (
                        <span className="tv-player__ep-active-badge">Đang phát</span>
                      )}
                    </div>
                    <div className="tv-player__ep-meta">
                      <span className="tv-player__ep-name">{ep.title}</span>
                      <span className="tv-player__ep-duration">{ep.durationLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
      {/* Audio & Subtitles Dialog (Apple TV+ Frosted Glass Standard) */}
      {showTracks && (
        <div
          className="tv-track-dialog"
          role="dialog"
          aria-label="Âm thanh và phụ đề"
          data-tv-focus-scope="true"
        >
          <div className="tv-track-header">
            <h2>Âm thanh & Phụ đề</h2>
            <span className="tv-track-hint">Dùng phím điều hướng để chọn • Back để thoát</span>
          </div>

          <div className="tv-track-content">
            {/* Section 1: Luồng âm thanh */}
            <div className="tv-track-section">
              <span className="tv-track-section-title">Luồng âm thanh</span>
              <div className="tv-track-options">
                {availableAudioTracks.map((track) => {
                  const isSelected = track.id === currentAudioTrackId;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      className={`secondary-button tv-track-btn ${isSelected ? 'is-selected' : ''}`}
                      data-tv-focusable="true"
                      data-tv-focus-default={isSelected ? 'true' : undefined}
                      data-focus-id={`audio-track-${track.id}`}
                      data-focus-row="1"
                      onClick={() => selectAudioTrack(track.id)}
                    >
                      <span className="tv-track-name">{track.name}</span>
                      {track.channels && (
                        <span className="tv-track-channels-badge">{track.channels}</span>
                      )}
                      {track.badge && (
                        <span className="tv-track-badge">{track.badge}</span>
                      )}
                      {isSelected && <span className="tv-track-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Phụ đề */}
            <div className="tv-track-section">
              <span className="tv-track-section-title">Phụ đề</span>
              <div className="tv-track-options">
                <button
                  type="button"
                  className={`secondary-button tv-track-btn ${selectedSubtitleIndex === -1 ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="track-off"
                  data-focus-row="2"
                  onClick={() => selectSubtitleTrack(-1)}
                >
                  <span className="tv-track-name">Tắt phụ đề</span>
                  {selectedSubtitleIndex === -1 && <span className="tv-track-check">✓</span>}
                </button>
                {currentEpisode?.subtitles?.map((track, index) => {
                  const isSelected = selectedSubtitleIndex === index;
                  return (
                    <button
                      key={track.url}
                      type="button"
                      className={`secondary-button tv-track-btn ${isSelected ? 'is-selected' : ''}`}
                      data-tv-focusable="true"
                      data-focus-id={`track-${index}`}
                      data-focus-row="2"
                      onClick={() => selectSubtitleTrack(index)}
                    >
                      <span className="tv-track-name">{track.label}</span>
                      {isSelected && <span className="tv-track-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Section 3: Đóng button */}
          <div className="tv-track-footer">
            <button
              type="button"
              className="primary-button tv-track-close-btn"
              data-tv-focusable="true"
              data-focus-id="track-close"
              data-focus-row="3"
              onClick={() => {
                setShowTracks(false);
                document.querySelector<HTMLElement>('[data-focus-id="player-audio"]')?.focus();
              }}
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Advanced Player Settings Modal (Apple TV & Netflix standard) */}
      {showSettings && (
        <div className="tv-settings-dialog" role="dialog" aria-label="Cài đặt phát video" data-tv-focus-scope>
          <div className="tv-settings-header">
            <h2>Cài đặt phát video</h2>
            <span className="tv-settings-hint">Dùng phím điều hướng để chọn • Back để thoát</span>
          </div>

          <div className="tv-settings-content">
            {/* Tỷ lệ khung hình */}
            <div className="tv-settings-group">
              <span className="tv-settings-label">Tỷ lệ khung hình:</span>
              <div className="tv-settings-options">
                <button
                  type="button"
                  className={`secondary-button ${aspectRatio === 'contain' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-ratio-contain"
                  data-focus-row="1"
                  onClick={() => changeAspectRatio('contain')}
                >
                  Chuẩn 16:9
                </button>
                <button
                  type="button"
                  className={`secondary-button ${aspectRatio === 'cover' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-ratio-cover"
                  data-focus-row="1"
                  onClick={() => changeAspectRatio('cover')}
                >
                  Phóng to (Cắt viền)
                </button>
                <button
                  type="button"
                  className={`secondary-button ${aspectRatio === 'fill' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-ratio-fill"
                  data-focus-row="1"
                  onClick={() => changeAspectRatio('fill')}
                >
                  Kéo đầy màn hình
                </button>
              </div>
            </div>

            {/* Cỡ chữ phụ đề */}
            <div className="tv-settings-group">
              <span className="tv-settings-label">Cỡ chữ phụ đề (Khoảng cách TV):</span>
              <div className="tv-settings-options">
                <button
                  type="button"
                  className={`secondary-button ${subtitleSize === 'small' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-sub-small"
                  data-focus-row="2"
                  onClick={() => changeSubtitleSize('small')}
                >
                  Nhỏ (24px)
                </button>
                <button
                  type="button"
                  className={`secondary-button ${subtitleSize === 'medium' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-sub-medium"
                  data-focus-row="2"
                  onClick={() => changeSubtitleSize('medium')}
                >
                  Vừa (34px - Khuyên dùng)
                </button>
                <button
                  type="button"
                  className={`secondary-button ${subtitleSize === 'large' ? 'is-selected' : ''}`}
                  data-tv-focusable="true"
                  data-focus-id="setting-sub-large"
                  data-focus-row="2"
                  onClick={() => changeSubtitleSize('large')}
                >
                  Lớn (44px)
                </button>
              </div>
            </div>

            {/* Tốc độ phát */}
            <div className="tv-settings-group">
              <span className="tv-settings-label">Tốc độ phát:</span>
              <div className="tv-settings-options">
                {[0.75, 1, 1.25, 1.5].map((speed, idx) => (
                  <button
                    key={speed}
                    type="button"
                    className={`secondary-button ${playbackSpeed === speed ? 'is-selected' : ''}`}
                    data-tv-focusable="true"
                    data-focus-id={`setting-speed-${idx}`}
                    data-focus-row="3"
                    onClick={() => changePlaybackSpeed(speed)}
                  >
                    {speed === 1 ? '1.0x (Chuẩn)' : `${speed}x`}
                  </button>
                ))}
              </div>
            </div>

            {/* Chất lượng video nếu có ABR levels */}
            {availableLevels.length > 0 && (
              <div className="tv-settings-group">
                <span className="tv-settings-label">Chất lượng video:</span>
                <div className="tv-settings-options">
                  <button
                    type="button"
                    className={`secondary-button ${currentLevel === -1 ? 'is-selected' : ''}`}
                    data-tv-focusable="true"
                    data-focus-id="setting-quality-auto"
                    data-focus-row="4"
                    onClick={() => changeQualityLevel(-1)}
                  >
                    Tự động (Auto ABR)
                  </button>
                  {availableLevels.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      className={`secondary-button ${currentLevel === lvl.id ? 'is-selected' : ''}`}
                      data-tv-focusable="true"
                      data-focus-id={`setting-quality-${lvl.id}`}
                      data-focus-row="4"
                      onClick={() => changeQualityLevel(lvl.id)}
                    >
                      {lvl.height}p
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="tv-settings-footer">
            <button
              type="button"
              className="primary-button"
              data-tv-focusable="true"
              data-focus-id="setting-close"
              data-focus-row="5"
              onClick={() => {
                setShowSettings(false);
                document.querySelector<HTMLElement>('[data-focus-id="player-settings"]')?.focus();
              }}
            >
              Đóng cài đặt
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
