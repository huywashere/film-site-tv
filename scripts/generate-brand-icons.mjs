import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const svgPath = path.join(root, 'apps', 'tv-ui', 'public', 'brand', 'flexphim-logo.svg');
const svgContent = fs.readFileSync(svgPath, 'utf8');

// Trích xuất base64 từ href="data:image/webp;base64,..."
const match = svgContent.match(/href="data:image\/webp;base64,([^"]+)"/);
if (!match || !match[1]) {
  console.error('Không tìm thấy dữ liệu base64 trong logo SVG.');
  process.exit(1);
}

const imageBuffer = Buffer.from(match[1], 'base64');

// Samsung (platforms/samsung-tizen/icon.png, 512×423) and LG
// (platforms/lg-webos/icon.png 80×80, largeIcon.png 130×130) need real PNG
// files at those sizes; this logo is WebP, so they are kept as committed
// PNGs and not written here.

// Ghi vào Android TV res/drawable
const androidRes = path.join(root, 'platforms', 'android-tv', 'app', 'src', 'main', 'res', 'drawable');
fs.mkdirSync(androidRes, { recursive: true });
fs.writeFileSync(path.join(androidRes, 'flexphim_logo.webp'), imageBuffer);
console.log(`✓ Đã đưa logo FlexPhim vào Android TV drawable`);

