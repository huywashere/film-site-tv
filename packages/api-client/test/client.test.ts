import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { TvApiClient } from '../src/index';
beforeEach(() => vi.stubGlobal('window', globalThis));
afterEach(() => vi.unstubAllGlobals());
it('loads all source groups through the TV backend with credentials', async () => {
  const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { slug: 'sample', servers: [] } })));
  const client = new TvApiClient({ baseUrl: 'https://flexphim.top', fetchImpl });
  await expect(client.getDetail('sample')).resolves.toMatchObject({ slug: 'sample' });
  expect(fetchImpl).toHaveBeenCalledWith('https://flexphim.top/api/v1/tv/movies/sample', expect.objectContaining({ credentials: 'include' }));
});
it('works without AbortSignal.any on older TV engines', async () => {
  const previous = AbortSignal.any;
  Object.defineProperty(AbortSignal, 'any', { value: undefined, configurable: true });
  try {
    const client = new TvApiClient({ baseUrl: 'https://flexphim.top', fetchImpl: vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { hero: {}, sections: [] } }))) });
    await expect(client.getHome(new AbortController().signal)).resolves.toHaveProperty('sections');
  } finally { Object.defineProperty(AbortSignal, 'any', { value: previous, configurable: true }); }
});

it('does not bind browser fetch to the API client', async () => {
  const fetchImpl = function(this: unknown) {
    expect(this).toBeUndefined();
    return Promise.resolve(new Response(JSON.stringify({data: {hero: {}, sections: []}})));
  } as typeof fetch;
  await new TvApiClient({baseUrl: 'https://flexphim.top', fetchImpl}).getHome();
});
