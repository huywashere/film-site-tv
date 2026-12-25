import type { TvServer } from '@netphim/tv-contracts';

/**
 * Groups a film's servers by how they are voiced, as the website does:
 * Vietsub, Thuyết minh, Lồng tiếng, then Song ngữ. Inside a group the servers
 * keep the site's provider order (our own uploads, KKPhim, NguonC, VSMov...).
 */
export type AudioKind = 'vietsub' | 'thuyet-minh' | 'long-tieng' | 'song-ngu';

export type ServerGroup = { kind: AudioKind; label: string; servers: TvServer[] };

const GROUP_LABELS: Record<AudioKind, string> = {
  vietsub: 'Vietsub',
  'thuyet-minh': 'Thuyết minh',
  'long-tieng': 'Lồng tiếng',
  'song-ngu': 'Song ngữ',
};
const GROUP_ORDER: AudioKind[] = ['vietsub', 'thuyet-minh', 'long-tieng', 'song-ngu'];

// The same providers count as bilingual as on the API (tv-normalizer.ts).
const BILINGUAL_PROVIDERS = new Set(['xink', 'vodphim', 'vicdn']);
const PROVIDER_RANK: Record<string, number> = { fp: 0, flexphim: 0, manual: 1, custom: 2, kkphim: 3, nguonc: 4, vsmov: 5, ophim: 6, xink: 7, vodphim: 7, vicdn: 8 };
// Short source codes for the source chips.
const PROVIDER_CODES: Record<string, string> = {
  fp: 'FP',
  flexphim: 'FP',
  manual: 'FP',
  custom: 'FP',
  kkphim: 'KK',
  nguonc: 'NC',
  vsmov: 'VS',
  ophim: 'OP',
  xink: 'VOD',
  vodphim: 'VOD',
  vicdn: 'VIC',
};

/** Plays in our own player (m3u8 or a file), not only in a provider's web page. */
export function isDirectServer(server: Pick<TvServer, 'episodes'>): boolean {
  return (server.episodes ?? []).some((episode) => (episode.sources ?? []).some((source) => source.kind !== 'embed'));
}

const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();

export function audioKind(server: Pick<TvServer, 'provider' | 'label'>): AudioKind {
  const label = fold(server.label);
  if (BILINGUAL_PROVIDERS.has(server.provider.toLowerCase()) || /song\s*ngu|bilingual/.test(label)) return 'song-ngu';
  if (/thuyet\s*minh/.test(label)) return 'thuyet-minh';
  if (/long\s*tieng/.test(label)) return 'long-tieng';
  return 'vietsub';
}

/** What a bilingual server adds to the original track, when its label says ("Vietsub", "Thuyết minh"). */
function bilingualVariant(label: string): string | undefined {
  const folded = fold(label);
  if (/thuyet\s*minh/.test(folded)) return 'Thuyết minh';
  if (/long\s*tieng/.test(folded)) return 'Lồng tiếng';
  if (/vietsub|phu\s*de/.test(folded)) return 'Vietsub';
  return undefined;
}

export function providerCode(provider: string): string {
  const key = provider.toLowerCase();
  return PROVIDER_CODES[key] ?? (provider.slice(0, 3).toUpperCase() || 'SV');
}

/**
 * A server's chip inside its group: the short source code, numbered when the
 * source repeats ("KK 2"); bilingual servers add what they offer ("Vietsub").
 */
export function serverChip(server: TvServer, group: ServerGroup): { code: string; detail?: string } {
  const detail = group.kind === 'song-ngu' ? bilingualVariant(server.label) : undefined;
  const key = (item: TvServer) => `${providerCode(item.provider)}|${group.kind === 'song-ngu' ? bilingualVariant(item.label) ?? '' : ''}`;
  const same = group.servers.filter((item) => key(item) === key(server));
  const code = providerCode(server.provider);
  return { code: same.length > 1 ? `${code} ${same.indexOf(server) + 1}` : code, detail };
}

/** The chip as one line of text, for headings and screen readers: "VOD · Vietsub". */
export function serverName(server: TvServer, group: ServerGroup): string {
  const chip = serverChip(server, group);
  return chip.detail ? `${chip.code} · ${chip.detail}` : chip.code;
}

export function groupServers(servers: TvServer[]): ServerGroup[] {
  const buckets = new Map<AudioKind, TvServer[]>();
  servers.forEach((server) => {
    const kind = audioKind(server);
    buckets.set(kind, [...(buckets.get(kind) ?? []), server]);
  });
  return GROUP_ORDER.filter((kind) => buckets.has(kind)).map((kind) => ({
    kind,
    label: GROUP_LABELS[kind],
    servers: (buckets.get(kind) ?? [])
      // Direct streams first (they play in our player), then provider order.
      .map((server, index) => ({
        server,
        index,
        rank: (isDirectServer(server) ? 0 : 100) + (PROVIDER_RANK[server.provider.toLowerCase()] ?? 20),
      }))
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map(({ server }) => server),
  }));
}
