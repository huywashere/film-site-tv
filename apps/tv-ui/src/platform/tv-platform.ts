/**
 * What differs between the TVs the same web app runs on:
 *  - Android TV: the Kotlin shell handles Back, media keys and exiting;
 *  - Samsung (Tizen) and LG (webOS): the page gets the remote's keys itself,
 *    some with their own key codes, and must close the app on its own.
 */
export type TvPlatform = 'android' | 'tizen' | 'webos' | 'browser';

type TizenApi = {
  tvinputdevice?: { registerKeyBatch?: (keys: string[]) => void; registerKey?: (key: string) => void };
  application?: { getCurrentApplication?: () => { exit: () => void; hide?: () => void } };
};
type PlatformWindow = Window & { tizen?: TizenApi; webOS?: { platformBack?: () => void }; FlexPhimNative?: unknown };

export function detectPlatform(userAgent: string, win?: Partial<PlatformWindow>): TvPlatform {
  if (win?.tizen || /Tizen/i.test(userAgent)) return 'tizen';
  if (win?.webOS || /Web0S|webOS|NetCast/i.test(userAgent)) return 'webos';
  if (win?.FlexPhimNative || /Android/i.test(userAgent)) return 'android';
  return 'browser';
}

/**
 * Key codes Samsung and LG remotes send, by the standard key name the app
 * already understands. Back is "BrowserBack"; existing code also checks the
 * raw 10009 / 461 codes.
 */
export const REMOTE_KEYS: Record<number, string> = {
  10009: 'BrowserBack', // Samsung Back
  461: 'BrowserBack', // LG Back
  10252: 'MediaPlayPause',
  415: 'MediaPlay',
  19: 'MediaPause',
  413: 'MediaStop',
  417: 'MediaFastForward',
  412: 'MediaRewind',
  10232: 'MediaTrackPrevious',
  10233: 'MediaTrackNext',
  37: 'ArrowLeft',
  38: 'ArrowUp',
  39: 'ArrowRight',
  40: 'ArrowDown',
  13: 'Enter',
};

/** The key's standard name, filling in what Samsung and LG leave as "Unidentified". */
export function remoteKeyName(key: string | undefined, keyCode: number): string | undefined {
  const known = REMOTE_KEYS[keyCode];
  if (!known) return undefined;
  if (known === 'BrowserBack') return key === 'BrowserBack' || key === 'GoBack' || !key || key === 'Unidentified' || key === 'XF86Back' ? known : undefined;
  return !key || key === 'Unidentified' || key.startsWith('XF86') ? known : undefined;
}

// Samsung delivers only the keys an app registers (Back and arrows always arrive).
const TIZEN_KEYS = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind', 'MediaTrackPrevious', 'MediaTrackNext'];

const OVERLAY_SELECTOR = '.tv-fullscreen-overlay, .tv-player, [role="dialog"], .tv-movie-dialog';
const EXIT_WINDOW_MS = 2000;

function exitApp(platform: TvPlatform) {
  const win = window as PlatformWindow;
  try {
    if (platform === 'tizen') {
      win.tizen?.application?.getCurrentApplication?.().exit();
      return;
    }
    window.close();
  } catch {
    // Nothing more an app page can do; the Home button still leaves.
  }
}

function showToast(message: string) {
  let toast = document.getElementById('tv-platform-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'tv-platform-toast';
    toast.setAttribute('role', 'status');
    toast.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:64px', 'transform:translateX(-50%)', 'z-index:2147483647',
      'padding:14px 28px', 'border-radius:12px', 'background:rgba(20,20,26,0.94)', 'color:#fff',
      'font:600 20px/1.4 "Be Vietnam Pro",sans-serif', 'pointer-events:none', 'transition:opacity 200ms ease',
    ].join(';');
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.style.opacity = '1';
  window.clearTimeout(Number(toast.dataset.timer || 0));
  toast.dataset.timer = String(window.setTimeout(() => { if (toast) toast.style.opacity = '0'; }, EXIT_WINDOW_MS));
}

/** Call once before the app renders. */
export function installTvPlatform(): TvPlatform {
  const win = window as PlatformWindow;
  const platform = detectPlatform(navigator.userAgent || '', win);
  document.documentElement.dataset.tvPlatform = platform;
  if (platform !== 'tizen' && platform !== 'webos') return platform;

  if (platform === 'tizen') {
    try {
      const input = win.tizen?.tvinputdevice;
      if (input?.registerKeyBatch) input.registerKeyBatch(TIZEN_KEYS);
      else TIZEN_KEYS.forEach((key) => { try { input?.registerKey?.(key); } catch { /* key not on this remote */ } });
    } catch {
      // Older firmware without the input API: arrows, OK and Back still work.
    }
  }

  let lastBackAt = 0;
  // Capture phase on window, registered before React's listeners: it sees
  // the key first, so it can give it its standard name and tell whether Back
  // will close something (a player, a dialog) or should leave the app.
  window.addEventListener('keydown', (event) => {
    const name = remoteKeyName(event.key, event.keyCode);
    if (name && name !== event.key) {
      try { Object.defineProperty(event, 'key', { value: name }); } catch { /* read-only on this engine */ }
    }
    if (name !== 'BrowserBack') return;
    if (document.querySelector(OVERLAY_SELECTOR)) return; // the overlay's own Back handling runs
    event.preventDefault();
    const now = Date.now();
    if (now - lastBackAt < EXIT_WINDOW_MS) {
      exitApp(platform);
      return;
    }
    lastBackAt = now;
    showToast('Nhấn Back lần nữa để thoát FlexPhim TV');
  }, { capture: true });

  // Samsung and LG keep a hidden app alive: stop the film when the viewer
  // leaves for another app or input, as their store rules ask.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    document.querySelectorAll('video').forEach((video) => { try { video.pause(); } catch { /* ignore */ } });
  });

  return platform;
}
