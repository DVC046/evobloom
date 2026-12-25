// Releases (docs/systems/release.md): `pnpm release` checks, builds and packs one into `releases/<id>/`;
// `pnpm release:deploy [id | --previous]` puts one live through the adapter of its host (a folder copy until the
// director picks a host: M5.G1); `pnpm release:serve [id]` serves what is live, or one release, as a static host would.
import { execFileSync, execSync } from 'node:child_process';
import {
  copyFileSync,
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { createGzip } from 'node:zlib';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const RELEASES = join(root, 'releases');
const LIVE = 'live';
const GAME = 'evobloom';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);

/** Every file under a folder, as sorted web paths. */
export function filesOf(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(dir, join(d.parentPath, d.name)).replaceAll('\\', '/'))
    .sort();
}

function copy(from, to, file) {
  mkdirSync(dirname(join(to, file)), { recursive: true });
  copyFileSync(join(from, file), join(to, file));
}

// ── Packing ─────────────────────────────────────────────────────────────────────────────────────

/** What is wrong with a site: the files its service worker keeps must be the files there are. */
export function siteProblems(site) {
  const files = filesOf(site).filter((f) => f !== 'sw.js' && f !== 'release.json');
  const problems = ['index.html', 'manifest.webmanifest']
    .filter((f) => !files.includes(f))
    .map((f) => `${f} is missing`);
  if (!existsSync(join(site, 'sw.js'))) return [...problems, 'sw.js is missing'];
  const list = /const FILES = (\[.*\]);/.exec(readFileSync(join(site, 'sw.js'), 'utf8'))?.[1];
  const kept = list ? JSON.parse(list) : [];
  for (const f of kept) if (!files.includes(f)) problems.push(`sw.js keeps ${f}, which is not there`);
  for (const f of files) if (!kept.includes(f)) problems.push(`sw.js does not keep ${f}`);
  return problems;
}

/** Packs a build: `site/` is what the host serves, `maps/` stays here to read a player's stack trace with. */
export function pack(build, info, releases = RELEASES) {
  const dir = join(releases, info.id);
  rmSync(dir, { recursive: true, force: true });
  for (const f of filesOf(build)) copy(build, join(dir, f.endsWith('.map') ? 'maps' : 'site'), f);
  const problems = siteProblems(join(dir, 'site'));
  if (problems.length > 0) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(`the build cannot be released:\n  ${problems.slice(0, 10).join('\n  ')}`);
  }
  writeJson(join(dir, 'site', 'release.json'), { game: GAME, ...info });
  return dir;
}

// ── Deploying ───────────────────────────────────────────────────────────────────────────────────

/** The release a site folder holds, or null. */
export function releaseIn(site) {
  const file = join(site, 'release.json');
  if (!existsSync(file)) return null;
  const info = readJson(file);
  return info.game === GAME ? info : null;
}

/**
 * The hosts a release can go to, `(site, target) => void`. Each uploads the new files first, then the page, the
 * service worker last (it makes players fetch the rest), and only then removes what the release does not have.
 */
const HOSTS = {
  folder(site, target) {
    if (existsSync(target) && readdirSync(target).length > 0 && !releaseIn(target))
      throw new Error(`${target} holds something else than a release: nothing copied`);
    const files = filesOf(site);
    const last = ['index.html', 'release.json', 'sw.js'];
    for (const f of [...files.filter((f) => !last.includes(f)), ...last]) copy(site, target, f);
    for (const f of filesOf(target)) if (!files.includes(f)) rmSync(join(target, f));
  },
};

const deploysOf = (releases) =>
  existsSync(join(releases, 'deploys.json')) ? readJson(join(releases, 'deploys.json')) : [];

/** The packed releases, the newest first. */
export function packed(releases = RELEASES) {
  if (!existsSync(releases)) return [];
  return readdirSync(releases)
    .filter((name) => name !== LIVE)
    .map((name) => releaseIn(join(releases, name, 'site')))
    .filter((info) => info !== null)
    .sort((a, b) => b.built.localeCompare(a.built));
}

/** Puts a release live: the one named, the one live before (`previous`), else the newest. Answers its info. */
export function deploy({ id, previous, force, host = 'folder', to, releases = RELEASES }) {
  const target = to ?? join(releases, LIVE);
  const deploys = deploysOf(releases);
  const here = deploys.filter((d) => d.host === host && d.to === target);
  const now = here.at(-1);
  const wanted = previous ? here.findLast((d) => d.id !== now.id)?.id : (id ?? packed(releases)[0]?.id);
  if (!wanted)
    throw new Error(previous ? 'no other release was live before' : 'no release: run `pnpm release`');
  const site = join(releases, wanted, 'site');
  const info = releaseIn(site);
  if (!info) throw new Error(`no release ${wanted} in ${releases}`);
  if (now && info.profile < now.profile && !force)
    throw new Error(
      `${wanted} reads profiles up to version ${info.profile}, and ${now.id} has written version ${now.profile}: its ` +
        'players would play unsaved. Release a fix instead, or say --force (docs/systems/release.md#rollback)',
    );
  HOSTS[host](site, target);
  deploys.push({ id: wanted, profile: info.profile, host, to: target, at: new Date().toISOString() });
  writeJson(join(releases, 'deploys.json'), deploys);
  return info;
}

// ── Serving ─────────────────────────────────────────────────────────────────────────────────────

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
const PACKED = new Set(['.png', '.woff', '.woff2']);
const HASHED = /^(assets\/.+-[\w-]{8}|models\/.+\.[0-9a-f]{10})\.\w+$/;

/** The headers a host must send for a file: a name with a hash never changes, every other is asked for again. */
export function headersFor(file) {
  return {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': HASHED.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache',
    'x-content-type-options': 'nosniff',
  };
}

/** A static host: files, gzip, an honest 404, nothing rewritten; only this machine reaches it. */
export function serve(site, port) {
  const base = resolve(site);
  const server = createServer((req, res) => {
    const refuse = (status) => res.writeHead(status, { 'content-type': 'text/plain' }).end(`${status}\n`);
    if (req.method !== 'GET' && req.method !== 'HEAD') return refuse(405);
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      return refuse(400);
    }
    const full = resolve(base, `.${path.endsWith('/') ? `${path}index.html` : path}`);
    if (!full.startsWith(base + sep) || !statSync(full, { throwIfNoEntry: false })?.isFile())
      return refuse(404);
    const headers = headersFor(relative(base, full).replaceAll('\\', '/'));
    const zip = !PACKED.has(extname(full)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
    res.writeHead(200, {
      ...headers,
      vary: 'accept-encoding',
      ...(zip ? { 'content-encoding': 'gzip' } : {}),
    });
    if (req.method === 'HEAD') return res.end();
    const file = createReadStream(full).on('error', () => res.destroy());
    if (zip) file.pipe(createGzip()).pipe(res);
    else file.pipe(res);
  });
  return new Promise((done, failed) => {
    server.once('error', failed);
    server.listen(port, 'localhost', () => done(server));
  });
}

// ── The commands ────────────────────────────────────────────────────────────────────────────────

const loadEnv = () => existsSync(join(root, '.env')) && process.loadEnvFile(join(root, '.env'));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const run = (command) => execSync(command, { cwd: root, stdio: 'inherit' });

function release({ dirty, 'skip-checks': skipChecks }) {
  const changed = git('status', '--porcelain') !== '';
  if (changed && !dirty)
    throw new Error('there are uncommitted changes: commit them, or try it out with --dirty');
  const { version } = readJson(join(root, 'apps', 'client', 'package.json'));
  const id = `${version}-${git('rev-parse', '--short=7', 'HEAD')}${changed ? '-dirty' : ''}`;
  if (!changed && existsSync(join(RELEASES, id)))
    throw new Error(`${id} is packed already: delete releases/${id} to pack it again`);
  const schema = readFileSync(join(root, 'packages/shared/src/schemas/profile.ts'), 'utf8');
  const profile = Number(/PROFILE_VERSION = (\d+)/.exec(schema)?.[1]);
  if (!profile) throw new Error('PROFILE_VERSION not found in packages/shared/src/schemas/profile.ts');

  run(skipChecks ? 'pnpm -s gen' : 'pnpm -s check:fast');
  // Not `pnpm build`: turbo may answer from its cache, which does not know the VITE_ settings.
  const build = join(root, '.build', 'release');
  run(`pnpm -F @eb/client exec vite build --outDir "${build}" --emptyOutDir`);
  const dir = pack(build, {
    id,
    version,
    commit: git('rev-parse', 'HEAD'),
    profile,
    built: new Date().toISOString(),
  });
  rmSync(build, { recursive: true, force: true });
  const bytes = filesOf(join(dir, 'site')).reduce((sum, f) => sum + statSync(join(dir, 'site', f)).size, 0);
  // Read as the build did, but only now: the rest of .env is for development.
  loadEnv();
  const { VITE_METRICS_URL: metrics } = process.env;
  console.log(
    metrics
      ? `· a player who opts in sends metrics to ${metrics}`
      : '· no metrics: VITE_METRICS_URL is empty',
  );
  console.log(`✔ releases/${id} · ${(bytes / 1e6).toFixed(1)} MB · put it live: pnpm release:deploy ${id}`);
}

async function main() {
  const [command, ...rest] = process.argv.slice(2);
  const { values, positionals } = parseArgs({
    args: rest,
    allowPositionals: true,
    options: {
      dirty: { type: 'boolean' },
      'skip-checks': { type: 'boolean' },
      previous: { type: 'boolean' },
      force: { type: 'boolean' },
      to: { type: 'string' },
      port: { type: 'string' },
    },
  });
  const [id] = positionals;
  if (command === 'pack') return release(values);
  if (command === 'deploy') {
    const to = values.to && resolve(values.to);
    const info = deploy({ id, previous: values.previous, force: values.force, to });
    console.log(`✔ ${info.id} is live in ${to ?? join(RELEASES, LIVE)} · look at it: pnpm release:serve`);
    return;
  }
  if (command === 'serve') {
    const site = id ? join(RELEASES, id, 'site') : join(RELEASES, LIVE);
    const info = releaseIn(site);
    if (!info) throw new Error(id ? `no release ${id}` : 'nothing is live: run `pnpm release:deploy`');
    loadEnv();
    const { DEV_SLOT } = process.env;
    const port = Number(values.port) || 5493 + 10 * (Number(DEV_SLOT) || 0);
    await serve(site, port);
    console.log(`✔ ${info.id} on http://localhost:${port} (Ctrl+C stops it)`);
    return;
  }
  throw new Error('usage: release.mjs pack | deploy | serve (docs/systems/release.md)');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    await main();
  } catch (error) {
    console.error(`✖ ${error.message}`);
    process.exit(1);
  }
}
