import { describe, expect, it } from 'vitest';
import type { TvServer } from '@netphim/tv-contracts';
import { audioKind, groupServers, serverName } from '../src/data/server-groups';

const server = (id: string, provider: string, label: string): TvServer => ({ id, provider, label, episodes: [] });

describe('server groups', () => {
  it('sorts servers into Vietsub, Thuyết minh, Lồng tiếng and Song ngữ', () => {
    const groups = groupServers([
      server('a', 'xink', 'Song Ngữ · Vietsub'),
      server('b', 'xink', 'Song Ngữ · Thuyết Minh'),
      server('c', 'nguonc', 'Vietsub #1'),
      server('d', 'nguonc', 'Thuyết minh #1'),
      server('e', 'vsmov', 'Thuyết minh #1'),
      server('f', 'kkphim', 'Vietsub'),
      server('g', 'kkphim', 'Lồng Tiếng'),
      server('h', 'fp', 'Server FP'),
    ]);
    expect(groups.map((group) => group.label)).toEqual(['Vietsub', 'Thuyết minh', 'Lồng tiếng', 'Song ngữ']);
    // Inside a group: our own uploads, then KKPhim, NguonC, VSMov.
    expect(groups[0].servers.map((item) => item.id)).toEqual(['h', 'f', 'c']);
    expect(groups[1].servers.map((item) => item.id)).toEqual(['d', 'e']);
    expect(groups[3].servers.map((item) => serverName(item, groups[3]))).toEqual(['VOD · Vietsub', 'VOD · Thuyết minh']);
    expect(groups[0].servers.map((item) => serverName(item, groups[0]))).toEqual(['FP', 'KK', 'NC']);
  });

  it('treats the bilingual catalogs as Song ngữ whatever the label says', () => {
    expect(audioKind(server('x', 'xink', 'Vietsub'))).toBe('song-ngu');
    expect(audioKind(server('y', 'kkphim', 'Thuyet Minh'))).toBe('thuyet-minh');
    expect(audioKind(server('z', 'ophim', 'Long tieng'))).toBe('long-tieng');
  });

  it('numbers repeated sources and names them by provider', () => {
    const [group] = groupServers([server('a', 'kkphim', 'Vietsub'), server('b', 'kkphim', 'Vietsub #2'), server('c', 'nguonc', 'Vietsub #1')]);
    expect(group.servers.map((item) => serverName(item, group))).toEqual(['KK 1', 'KK 2', 'NC']);
  });

  it('shows ViCDN as VIC, with no made-up language', () => {
    const groups = groupServers([server('v', 'vicdn', 'Song Ngữ · ViCDN'), server('x', 'xink', 'Song Ngữ · Vietsub')]);
    expect(groups[0].servers.map((item) => serverName(item, groups[0]))).toEqual(['VOD · Vietsub', 'VIC']);
  });
});
