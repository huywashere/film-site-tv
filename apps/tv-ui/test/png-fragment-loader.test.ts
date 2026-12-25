import { describe, expect, it } from 'vitest';
import { decodePngSegment, findTransportStream, needsPngTransport } from '../src/components/player/png-fragment-loader';

const PNG_HEAD = [137, 80, 78, 71, 13, 10, 26, 10];

function chunk(type: string, data: number[] = []) {
  const length = [24, 16, 8, 0].map((shift) => (data.length >>> shift) & 0xff);
  return [...length, ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0];
}

function transportStream(packets: number) {
  const bytes: number[] = [];
  for (let p = 0; p < packets; p++) {
    bytes.push(0x47);
    for (let i = 1; i < 188; i++) bytes.push((p + i) & 0x7f);
  }
  return bytes;
}

describe('png fragment loader', () => {
  it('spots PNG-wrapped segments', () => {
    expect(needsPngTransport('https://p25.streamvsmov.com/file/x/file-tiktok_1.png')).toBe(true);
    expect(needsPngTransport('https://s4.phim1280.tv/hls/seg-1.ts')).toBe(false);
  });

  it('returns the video bytes appended after a small PNG (VSMov)', async () => {
    const ts = transportStream(6);
    const file = Uint8Array.from([...PNG_HEAD, ...chunk('IHDR', new Array(13).fill(1)), ...chunk('IEND'), 0, 0, ...ts]);
    const out = new Uint8Array(await decodePngSegment(file.buffer));
    expect(out.length).toBe(ts.length);
    expect(out[0]).toBe(0x47);
    expect(out[188]).toBe(0x47);
  });

  it('leaves an ordinary segment untouched', async () => {
    const ts = Uint8Array.from(transportStream(4));
    expect(new Uint8Array(await decodePngSegment(ts.buffer))).toEqual(ts);
  });

  it('finds no stream in random bytes', () => {
    expect(findTransportStream(new Uint8Array(2000).fill(7), 0)).toBe(-1);
  });
});
