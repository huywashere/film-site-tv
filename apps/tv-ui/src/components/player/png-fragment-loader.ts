// Copied from the website (apps/web/src/lib/tiktok-png.ts) so the TV player
// handles the same sources. Some providers (VSMov, TikTok-hosted streams) wrap
// each MPEG-TS segment in a PNG image; HLS.js needs the video bytes back.
/* eslint-disable @typescript-eslint/no-explicit-any */
const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const FPNG_MAGIC = [0x46, 0x50, 0x4e, 0x47];
const MAX_TEXT = 24 * 1024 * 1024;
const MAX_PIXEL_BUFFER = 36 * 1024 * 1024;

export function needsPngTransport(value: string, depth = 0): boolean {
  if (depth > 2) return false;
  try {
    const url = new URL(value, 'https://flexphim.local');
    const nested = url.searchParams.get('url');
    if (nested && needsPngTransport(nested, depth + 1)) return true;
    return (
      /\.png$/i.test(url.pathname) ||
      /^([a-z0-9-]+\.)?tiktokcdn(?:-[a-z0-9-]+)?\.com$/i.test(url.hostname) ||
      ['tiktokcdn.com', 'ibyteimg.com', 'byteoversea.com'].some(
        (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
      )
    );
  } catch {
    return false;
  }
}

/** Decode before HLS.js decrypts; ordinary HLS keeps its existing progressive loader. */
export function createPngFragmentLoader(BaseLoader: any) {
  return class PngFragmentLoader extends BaseLoader {
    private cancelled = false;
    load(context: any, config: any, callbacks: any) {
      this.cancelled = false;
      if (!needsPngTransport(context.url)) return super.load(context, config, callbacks);
      super.load(context, config, {
        ...callbacks,
        // PNG chunks cannot be sent to the MPEG-TS parser progressively.
        onProgress: undefined,
        onSuccess: async (response: any, stats: any, ctx: any, details: any) => {
          try {
            const data = await decodePngSegment(response.data);
            if (!this.cancelled) {
              // HLS.js feeds its demuxer through onProgress, even for one complete fragment.
              callbacks.onProgress?.(stats, ctx, data, details);
              callbacks.onSuccess({ ...response, data }, stats, ctx, details);
            }
          } catch {
            if (!this.cancelled)
              callbacks.onError(
                { code: 0, text: 'Invalid PNG video payload' },
                ctx,
                details,
                stats,
              );
          }
        },
      });
    }
    abort() {
      this.cancelled = true;
      super.abort();
    }
    destroy() {
      this.cancelled = true;
      super.destroy();
    }
  };
}

async function inflateDeflate(bytes: Uint8Array, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([Uint8Array.from(bytes)])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  const reader = stream.getReader();
  const blocks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) throw new Error('Compressed PNG data too large');
      blocks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  const result = new Uint8Array(new ArrayBuffer(size));
  let cursor = 0;
  for (const block of blocks) {
    result.set(block, cursor);
    cursor += block.length;
  }
  return result;
}

function unfilterPixelStream(
  raw: Uint8Array,
  width: number,
  height: number,
  colorType: number,
): Uint8Array {
  const bpp = colorType === 2 ? 3 : colorType === 6 ? 4 : 0;
  if (!bpp) throw new Error('Unsupported PNG color type');
  const rowBytes = width * bpp;
  const expectedRaw = height * (1 + rowBytes);
  if (raw.length !== expectedRaw) throw new Error('Corrupt PNG scanlines');

  const rgba = new Uint8Array(height * rowBytes);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + rowBytes);
    const filter = raw[rowStart];
    const srcOff = rowStart + 1;
    const dstOff = y * rowBytes;
    for (let i = 0; i < rowBytes; i++) {
      const x = raw[srcOff + i] ?? 0;
      const a = i >= bpp ? rgba[dstOff + i - bpp] ?? 0 : 0;
      const b = y > 0 ? rgba[dstOff - rowBytes + i] ?? 0 : 0;
      const c = y > 0 && i >= bpp ? rgba[dstOff - rowBytes + i - bpp] ?? 0 : 0;
      let val = x;
      if (filter === 1) val = (x + a) & 0xff;
      else if (filter === 2) val = (x + b) & 0xff;
      else if (filter === 3) val = (x + ((a + b) >> 1)) & 0xff;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        val = (x + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 0xff;
      } else if (filter !== 0) {
        throw new Error('Invalid PNG scanline filter');
      }
      rgba[dstOff + i] = val;
    }
  }
  if (bpp === 3) return rgba;
  const rgb = new Uint8Array(width * height * 3);
  for (let s = 0, d = 0; s < rgba.length; s += 4, d += 3) {
    rgb[d] = rgba[s] ?? 0;
    rgb[d + 1] = rgba[s + 1] ?? 0;
    rgb[d + 2] = rgba[s + 2] ?? 0;
  }
  return rgb;
}

const TS_PACKET = 188;
const TS_SYNC = 0x47;

/**
 * Offset of an MPEG-TS stream starting at or after `from` (four sync bytes one
 * packet apart), or -1. Only the first 64 KiB after the image are searched.
 */
export function findTransportStream(bytes: Uint8Array, from: number): number {
  const last = Math.min(bytes.length - TS_PACKET * 3 - 1, from + 64 * 1024);
  for (let i = Math.max(0, from); i <= last; i++) {
    if (
      bytes[i] === TS_SYNC &&
      bytes[i + TS_PACKET] === TS_SYNC &&
      bytes[i + TS_PACKET * 2] === TS_SYNC &&
      bytes[i + TS_PACKET * 3] === TS_SYNC
    ) {
      return i;
    }
  }
  return -1;
}

/** Return ordinary segments untouched; unpack RGB pixel PNGs or legacy iTXt payload PNGs. */
export async function decodePngSegment(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buffer);
  if (!PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)) return buffer;
  if (bytes.length > MAX_TEXT) throw new Error('PNG segment too large');
  const view = new DataView(buffer);
  const decoder = new TextDecoder();
  const parts = new Map<number, string>();
  const idatParts: Uint8Array[] = [];
  let ihdrWidth = 0;
  let ihdrHeight = 0;
  let ihdrDepth = 0;
  let ihdrColorType = -1;
  let offset = 8,
    total = 0,
    ended = false;

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const end = offset + 8 + length;
    if (end + 4 > bytes.length) throw new Error('Truncated PNG');
    const type = decoder.decode(bytes.subarray(offset + 4, offset + 8));
    if (type === 'IEND') {
      ended = true;
      // VSMov style: a tiny real PNG, then the MPEG-TS bytes appended after it.
      const appended = findTransportStream(bytes, end + 4);
      if (appended >= 0) return bytes.slice(appended).buffer;
      break;
    }
    if (type === 'IHDR' && length === 13) {
      ihdrWidth = view.getUint32(offset + 8);
      ihdrHeight = view.getUint32(offset + 12);
      ihdrDepth = bytes[offset + 16] ?? 0;
      ihdrColorType = bytes[offset + 17] ?? -1;
    } else if (type === 'IDAT') {
      idatParts.push(bytes.subarray(offset + 8, end));
    } else if (type === 'iTXt') {
      let p = offset + 8;
      const readString = () => {
        const zero = bytes.indexOf(0, p);
        if (zero < p || zero >= end) throw new Error('Malformed PNG text');
        const text = decoder.decode(bytes.subarray(p, zero));
        p = zero + 1;
        return text;
      };
      const keyword = readString();
      if (/^payload-\d+$/.test(keyword)) {
        const index = Number(keyword.slice(8));
        const compressed = bytes[p++] ?? 255,
          method = bytes[p++] ?? 255;
        if (compressed > 1 || method !== 0 || parts.has(index) || index < 1)
          throw new Error('Invalid PNG payload');
        readString();
        readString();
        let textBytes = bytes.subarray(p, end);
        if (compressed) {
          textBytes = await inflateDeflate(textBytes, 32768);
        }
        if (textBytes.length > 32768 || (total += textBytes.length) > MAX_TEXT)
          throw new Error('PNG payload too large');
        const text = decoder.decode(textBytes);
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(text)) throw new Error('Invalid base64 payload');
        parts.set(index, text);
      }
    }
    offset = end + 4;
  }

  if (!ended) throw new Error('Truncated PNG');

  if (parts.size > 0) {
    const ordered = [...parts].sort(([a], [b]) => a - b);
    if (ordered.some(([index], position) => index !== position + 1))
      throw new Error('Incomplete PNG payload');
    const encoded = ordered.map(([, text]) => text).join('');
    const binary = atob(encoded);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0)).buffer;
  }

  if (
    !idatParts.length ||
    ihdrWidth <= 0 ||
    ihdrHeight <= 0 ||
    ihdrDepth !== 8 ||
    (ihdrColorType !== 2 && ihdrColorType !== 6)
  ) {
    throw new Error('Missing PNG payload');
  }

  const totalIdat = idatParts.reduce((sum, p) => sum + p.length, 0);
  const compressedIdat = new Uint8Array(totalIdat);
  let pos = 0;
  for (const part of idatParts) {
    compressedIdat.set(part, pos);
    pos += part.length;
  }
  const rawScanlines = await inflateDeflate(compressedIdat, MAX_PIXEL_BUFFER);
  const rgb = unfilterPixelStream(rawScanlines, ihdrWidth, ihdrHeight, ihdrColorType);
  if (rgb.length < 8 || !FPNG_MAGIC.every((b, idx) => rgb[idx] === b)) {
    throw new Error('Missing PNG payload');
  }
  const payloadLen = new DataView(rgb.buffer, rgb.byteOffset, 8).getUint32(4);
  if (!payloadLen || 8 + payloadLen > rgb.length) {
    throw new Error('Invalid PNG payload length');
  }
  return rgb.slice(8, 8 + payloadLen).buffer;
}

