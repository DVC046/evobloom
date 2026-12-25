// `pnpm e2e <area> [Playwright options]`: the specs whose file name matches, on the phone project
// (390×844, touch) unless a `--project` is named. `--all` runs every project (the five screens,
// webgl2): at a card's end when it changed input or layout, and at the major points
// (docs/systems/testing.md#three-tiers). The other engines run by name only: `pnpm e2e run --project=firefox` (or `webkit`).
// An area is matched against the spec file names in `e2e/specs/` only: Playwright matches its file filters
// against the whole path, where a word of the clone's folder (`evobloom`) would match every spec.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const specs = readdirSync(fileURLToPath(new URL('../../e2e/specs/', import.meta.url))).filter((f) =>
  f.endsWith('.ts'),
);
/** What `--all` runs: every project but the other engines. Keep in step with e2e/playwright.config.ts. */
const ALL = ['phone', 'small', 'sideways', 'tablet', 'desktop', 'webgl2', 'build'];
// Playwright options whose value is the next argument (not a file filter).
const takesValue = new Set([
  '-g',
  '--grep',
  '--grep-invert',
  '-j',
  '--workers',
  '--retries',
  '--reporter',
  '--timeout',
  '--repeat-each',
  '-c',
  '--config',
  '--max-failures',
  '--output',
  '--shard',
  '--project',
  '--global-timeout',
  '--trace',
  '--tsconfig',
]);

// Never headed (e2e/playwright.config.ts): a headed Chrome under pointer lock takes the desk's real
// cursor. Playwright's own `--headed`, `--debug` and `--ui` override the config, so they are dropped
// here unless `E2E_HEADED=1` asks to watch a run on purpose.
const watching = !!process.env.E2E_HEADED;
const showsWindow = new Set(['--headed', '--debug', '--ui']);
const args = process.argv.slice(2).filter((a) => {
  if (watching || !showsWindow.has(a)) return true;
  console.warn(`e2e: ${a} dropped (runs stay headless; E2E_HEADED=1 to watch one)`);
  return false;
});
const all = args.includes('--all');
const rest = [];
/** The spec files and filters named, apart from the options. */
const named = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--all') continue;
  if (a.startsWith('-')) {
    rest.push(a);
    if (takesValue.has(a) && i + 1 < args.length) rest.push(args[++i]);
    continue;
  }
  // A bare area (no path, location or regex): the spec files whose name contains it, each named whole.
  const hits = /^[\w.-]+$/.test(a) ? specs.filter((f) => f.toLowerCase().includes(a.toLowerCase())) : [];
  const files = hits.length ? hits : [a];
  rest.push(...files);
  named.push(...files);
}
// The build's specs (`*.build.spec.ts`) run on their own project and server, a production build under `vite preview`;
// the others on the dev server. Playwright starts the servers E2E_SERVERS names.
const isBuildSpec = (a) => a.endsWith('.build.spec.ts');
const onlyBuild = named.length > 0 && named.every(isBuildSpec);
if (!all && !rest.some((a) => a.startsWith('--project')))
  rest.push(onlyBuild ? '--project=build' : '--project=phone');
if (all && !rest.some((a) => a.startsWith('--project'))) rest.push(...ALL.map((p) => `--project=${p}`));
const at = rest.findIndex((a) => a.startsWith('--project'));
const project = at < 0 ? undefined : rest[at].includes('=') ? rest[at].split('=')[1] : rest[at + 1];
const servers = all ? 'dev,build' : project === 'build' ? 'build' : 'dev';
const quote = (a) => (/[\s"&|<>^()]/.test(a) ? `"${a.replaceAll('"', '\\"')}"` : a);
const env = { ...process.env };
if (!watching) delete env.PWDEBUG; // PWDEBUG opens a headed browser too
env.E2E_SERVERS = servers;
const r = spawnSync(`pnpm -F @eb/e2e exec playwright test ${rest.map(quote).join(' ')}`, {
  stdio: 'inherit',
  shell: true,
  env,
});
process.exit(r.status ?? 1);
