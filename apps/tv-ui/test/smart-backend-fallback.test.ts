// The packaged APK loads from file://, which is what turns the backend on.
// The setup file defines a read-only window; replace it (setTimeout stays
// a live lookup so fake timers apply).
Object.defineProperty(globalThis, 'window', {
  configurable: true,
  value: {
    location: { origin: 'null', protocol: 'file:' },
    setTimeout: (...args: Parameters<typeof setTimeout>) => globalThis.setTimeout(...args),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => globalThis.clearTimeout(id),
  },
});

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TvApiError } from '@netphim/tv-api-client';

const backend = vi.hoisted(() => ({
  getDetail: vi.fn(),
  getCatalog: vi.fn(),
}));
vi.mock('../src/data/tv-client', () => ({ tvClient: backend }));

type Mod = typeof import('../src/data/direct-movie-provider');
let mod: Mod;

const fullDetail = { slug: 'phim', servers: [{ name: 'KKPhim' }, { name: 'VSMov' }, { name: 'Xink' }, { name: 'NguonC' }] };
const directDetail = { slug: 'phim', servers: [{ name: 'KKPhim' }] };

beforeAll(async () => {
  mod = await import('../src/data/direct-movie-provider');
});

beforeEach(() => {
  mod.resetBackendHealthForTests();
  backend.getDetail.mockReset();
  backend.getCatalog.mockReset();
  vi.spyOn(mod.directMovieProvider, 'getDetail').mockResolvedValue(directDetail as never);
});

describe('preferDirectServers', () => {
  const server = (id: string, kinds: string[]) => ({
    id,
    label: id,
    episodes: [{ key: '1', title: 'Tập 1', sources: kinds.map((kind, i) => ({ id: `${id}-${i}`, kind, url: `https://x/${id}` })) }],
  });

  it('keeps embed-only servers but puts the direct ones first', () => {
    const detail = { slug: 'p', servers: [server('nc', ['embed']), server('kk', ['hls', 'embed']), server('tm', ['embed'])] };
    expect(mod.preferDirectServers(detail as never).servers.map((s) => s.id)).toEqual(['kk', 'nc', 'tm']);
  });

  it('keeps embeds when they are all the movie has', () => {
    const detail = { slug: 'p', servers: [server('nc', ['embed']), server('nc2', ['embed'])] };
    expect(mod.preferDirectServers(detail as never).servers).toHaveLength(2);
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('smart backend fallback', () => {
  it('waits for a slow backend detail instead of dropping to two sources', async () => {
    vi.useFakeTimers();
    backend.getDetail.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(fullDetail), 4_000)));
    const pending = mod.getSmartDetail('phim');
    await vi.advanceTimersByTimeAsync(4_000);
    await expect(pending).resolves.toBe(fullDetail);
    expect(mod.directMovieProvider.getDetail).not.toHaveBeenCalled();
  });

  it('a single failure falls back once but keeps using the backend', async () => {
    backend.getDetail.mockRejectedValueOnce(new TvApiError('down', 503)).mockResolvedValueOnce(fullDetail);
    await expect(mod.getSmartDetail('phim')).resolves.toBe(directDetail);
    await expect(mod.getSmartDetail('phim')).resolves.toBe(fullDetail);
    expect(backend.getDetail).toHaveBeenCalledTimes(2);
  });

  it('two failures in a row skip the backend for a while', async () => {
    backend.getDetail.mockRejectedValue(new TypeError('Failed to fetch'));
    await mod.getSmartDetail('phim');
    await mod.getSmartDetail('phim');
    await mod.getSmartDetail('phim');
    expect(backend.getDetail).toHaveBeenCalledTimes(2);
  });

  it('a 404 from the backend does not mark it offline', async () => {
    backend.getDetail.mockRejectedValue(new TvApiError('missing', 404));
    await mod.getSmartDetail('a');
    await mod.getSmartDetail('b');
    await mod.getSmartDetail('c');
    expect(backend.getDetail).toHaveBeenCalledTimes(3);
  });

  it('leaving the screen aborts without blaming the backend', async () => {
    const controller = new AbortController();
    backend.getDetail.mockImplementation((_slug: string, signal: AbortSignal) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new TvApiError('aborted')));
    }));
    const pending = mod.getSmartDetail('phim', controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    expect(mod.directMovieProvider.getDetail).not.toHaveBeenCalled();

    backend.getDetail.mockResolvedValue(fullDetail);
    await expect(mod.getSmartDetail('phim')).resolves.toBe(fullDetail);
  });
});
