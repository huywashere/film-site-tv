import { describe, expect, it } from 'vitest';
import { detectPlatform, remoteKeyName } from '../src/platform/tv-platform';
import { focusVisibleToFocus, MIN_TV_CHROME } from '../vite.config';
// @ts-expect-error plain ESM script without types
import { appVersion } from '../../../scripts/package-tv-platforms.mjs';

describe('TV platform', () => {
  it('tells Samsung, LG and Android TVs apart', () => {
    expect(detectPlatform('Mozilla/5.0 (SMART-TV; LINUX; Tizen 6.5) AppleWebKit/537.36 Chrome/85.0 TV Safari/537.36')).toBe('tizen');
    expect(detectPlatform('Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/87.0 Safari/537.36 WebAppManager')).toBe('webos');
    expect(detectPlatform('Mozilla/5.0 (Linux; Android 11; BRAVIA 4K) AppleWebKit/537.36 Chrome/120.0 Safari/537.36')).toBe('android');
    expect(detectPlatform('Mozilla/5.0 (Windows NT 10.0) Chrome/130.0')).toBe('browser');
  });

  it('names the remote keys Samsung and LG leave unnamed', () => {
    expect(remoteKeyName('XF86Back', 10009)).toBe('BrowserBack');
    expect(remoteKeyName('Unidentified', 461)).toBe('BrowserBack');
    expect(remoteKeyName('Unidentified', 415)).toBe('MediaPlay');
    expect(remoteKeyName(undefined, 10252)).toBe('MediaPlayPause');
    expect(remoteKeyName('XF86AudioRewind', 412)).toBe('MediaRewind');
    // Keys that already have a proper name are left alone.
    expect(remoteKeyName('ArrowLeft', 37)).toBeUndefined();
    expect(remoteKeyName('Enter', 13)).toBeUndefined();
    expect(remoteKeyName('Unidentified', 9999)).toBeUndefined();
  });

  it('keeps focus rings on TV browsers without :focus-visible', () => {
    expect(focusVisibleToFocus('.a:focus, .a:focus-visible { color: #fff }')).toBe('.a:focus, .a:focus { color: #fff }');
    expect(MIN_TV_CHROME).toBeLessThanOrEqual(85); // Samsung 2022 ships Chromium 85
  });

  it('numbers Samsung / LG builds like the APK', () => {
    expect(appVersion({ GITHUB_RUN_NUMBER: '42' })).toBe('1.0.42');
    expect(appVersion({ TV_APP_VERSION: '2.1.7' })).toBe('2.1.7');
    expect(appVersion({ TV_APP_VERSION: 'x' })).toBe('1.0.0');
    expect(appVersion({})).toBe('1.0.0');
  });
});
