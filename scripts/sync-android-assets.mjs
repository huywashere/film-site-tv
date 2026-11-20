import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const root = path.resolve(__dirname, '..');

const source = path.join(root, 'apps', 'tv-ui', 'dist');

if (!fs.existsSync(source)) {
  console.error('Source directory does not exist. Please run "pnpm build" first.');
  process.exit(1);
}

const targets = [
  path.join(root, 'platforms', 'android-tv', 'app', 'src', 'main', 'assets', 'dist'),
  path.join(root, 'platforms', 'samsung-tizen', 'dist'),
  path.join(root, 'platforms', 'lg-webos', 'dist'),
];

for (const target of targets) {
  fs.rmSync(target, { recursive: true, force: true });
  fs.mkdirSync(target, { recursive: true });
  fs.cpSync(source, target, { recursive: true });
  console.log(`✓ Synchronized assets to ${target}`);
}
