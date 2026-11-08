/**
 * Image Optimizer Service using Cloudflare Global Edge CDN (wsrv.nl)
 * Tự động chuyển đổi định dạng ảnh sang WebP tối ưu, giảm kích thước ảnh từ 1-2MB
 * xuống còn 30-50KB, giúp TV tải poster và backdrop tức thì, chống giật lag và tiết kiệm RAM.
 */

// Danh sách domain bị wsrv.nl giới hạn policy hoặc ưu tiên tải CDN trực tiếp
const DIRECT_DOMAINS = [
  'phimimg.com',
  'localhost',
  '127.0.0.1',
];

export interface OptimizeImageOptions {
  width?: number;
  height?: number;
  quality?: number;
  format?: 'webp' | 'jpg' | 'png';
}

export function optimizeImageUrl(
  url?: string,
  options: OptimizeImageOptions = {},
): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }

  // Không lồng 2 lần wsrv.nl
  if (trimmed.includes('wsrv.nl')) {
    return trimmed;
  }

  // Kiểm tra domain tải trực tiếp
  const isDirect = DIRECT_DOMAINS.some((d) => trimmed.includes(d));
  if (isDirect) {
    return trimmed;
  }

  const { width, height, quality = 80, format = 'webp' } = options;
  const params = new URLSearchParams({
    url: trimmed,
    output: format,
    q: String(quality),
  });

  if (width) params.set('w', String(width));
  if (height) params.set('h', String(height));

  return `https://wsrv.nl/?${params.toString()}`;
}

