/**
 * Packages the built TV app (apps/tv-ui/dist) for Samsung and LG TVs.
 *
 *   pnpm build                                  # builds apps/tv-ui/dist first
 *   node scripts/package-tv-platforms.mjs       # both
 *   node scripts/package-tv-platforms.mjs webos # or: tizen
 *
 * Output in platforms/<tv>/out/:
 *   LG webOS     top.flexphim.tv_<version>_all.ipk  (ares-package from @webos-tools/cli)
 *   Samsung      FlexPhim TV.wgt, signed            (needs the Tizen CLI and a certificate
 *                profile: TIZEN_CLI=path\to\tizen.bat, TIZEN_SECURITY_PROFILE=<name>)
 * Without the Tizen tools the Samsung project is still prepared in
 * platforms/samsung-tizen/build/ for Tizen Studio to sign and install.
 *
 * Version: TV_APP_VERSION, else 1.0.<GITHUB_RUN_NUMBER>, else 1.0.0.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'apps', 'tv-ui', 'dist');
const isWindows = process.platform === 'win32';

export function appVersion(env = process.env) {
  const explicit = String(env.TV_APP_VERSION || '').trim();
  if (/^\d{1,3}\.\d{1,3}\.\d{1,5}$/.test(explicit)) return explicit;
  const run = Number.parseInt(String(env.GITHUB_RUN_NUMBER || ''), 10);
  return Number.isFinite(run) && run > 0 ? `1.0.${Math.min(run, 65535)}` : '1.0.0';
}

function stage(platformDir, extraFiles) {
  const build = path.join(platformDir, 'build');
  fs.rmSync(build, { recursive: true, force: true });
  fs.mkdirSync(build, { recursive: true });
  fs.cpSync(dist, build, { recursive: true });
  for (const file of extraFiles) fs.copyFileSync(path.join(platformDir, file), path.join(build, file));
  const out = path.join(platformDir, 'out');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  return { build, out };
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', shell: isWindows, ...options });
  return result.status === 0;
}

function packageWebos(version) {
  const dir = path.join(root, 'platforms', 'lg-webos');
  const { build, out } = stage(dir, ['icon.png', 'largeIcon.png']);
  const appinfo = JSON.parse(fs.readFileSync(path.join(dir, 'appinfo.json'), 'utf8'));
  fs.writeFileSync(path.join(build, 'appinfo.json'), `${JSON.stringify({ ...appinfo, version }, null, 2)}\n`);
  // The bundle is already minified; ares-package's own minifier only slows it down.
  const ok = run('npx', ['--yes', '-p', '@webos-tools/cli@3', 'ares-package', '--no-minify', '-o', out, build]);
  if (!ok) throw new Error('ares-package failed');
  const ipk = fs.readdirSync(out).find((name) => name.endsWith('.ipk'));
  if (!ipk) throw new Error('ares-package produced no .ipk');
  console.log(`✓ LG webOS: ${path.join(out, ipk)}`);
}

function packageTizen(version) {
  const dir = path.join(root, 'platforms', 'samsung-tizen');
  const { build, out } = stage(dir, ['icon.png']);
  const config = fs.readFileSync(path.join(dir, 'config.xml'), 'utf8')
    .replace(/(<widget\b[^>]*\bversion=")[^"]*(")/, `$1${version}$2`);
  fs.writeFileSync(path.join(build, 'config.xml'), config);

  const cli = process.env.TIZEN_CLI || 'tizen';
  const profile = process.env.TIZEN_SECURITY_PROFILE;
  if (!profile) {
    console.log(`• Samsung Tizen: project ready in ${build}`);
    console.log('  Set TIZEN_SECURITY_PROFILE (and TIZEN_CLI) to sign a .wgt, or import the folder in Tizen Studio.');
    return;
  }
  const ok = run(cli, ['package', '-t', 'wgt', '-s', profile, '-o', out, '--', build]);
  if (!ok) throw new Error('tizen package failed');
  const wgt = fs.readdirSync(out).find((name) => name.endsWith('.wgt'));
  if (!wgt) throw new Error('tizen package produced no .wgt');
  console.log(`✓ Samsung Tizen: ${path.join(out, wgt)}`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (!fs.existsSync(path.join(dist, 'index.html'))) {
    console.error('apps/tv-ui/dist is missing: run "pnpm build" first.');
    process.exit(1);
  }
  const which = (process.argv[2] || 'all').toLowerCase();
  const version = appVersion();
  try {
    if (which === 'all' || which === 'webos') packageWebos(version);
    if (which === 'all' || which === 'tizen') packageTizen(version);
  } catch (error) {
    console.error(`✗ ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}
