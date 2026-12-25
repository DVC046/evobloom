// e2e by area (docs/systems/testing.md#e2e-by-area): `pnpm e2e <area>` runs the specs whose file name
// matches. A dedicated port per DEV_SLOT (client 5495+10·slot), so a run never
// meets a developer's `pnpm dev`. The installed Chrome with its GPU locally; Chromium on CI. One
// project per screen class (docs/adr/0008-layouts-by-screen-class.md): the upright phone is the
// default, `--all` runs every one of them and the WebGL 2 fallback. The other engines (`firefox`, `webkit`)
// run by name only, the smoke and the run.
import { lookup } from 'node:dns/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import type { GameOptions } from './fixtures/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
if (existsSync(join(root, '.env'))) process.loadEnvFile(join(root, '.env'));
const slot = Number(process.env.DEV_SLOT ?? 0) || 0;
const clientPort = 5495 + 10 * slot;
const ci = !!process.env.CI;
// The build's own specs (`*.build.spec.ts`: offline, updates) run on `vite preview` of a production build in
// `.build/e2e-client-s<slot>`, project `build`; `pnpm e2e` starts that server only when they run (E2E_SERVERS).
const previewPort = 5497 + 10 * slot;
export const BUILD_DIR = join(root, '.build', `e2e-client-s${slot}`);
const servers = (process.env.E2E_SERVERS ?? 'dev').split(',');
const BUILD_SPECS = /\.build\.spec\.ts$/;

const touch = (width: number, height: number) => ({
  viewport: { width, height },
  deviceScaleFactor: 2,
  hasTouch: true,
  isMobile: true,
});

/** Chrome's own launch: Playwright hands a project's `use` to whichever browser it names. */
const chrome = {
  ...(ci ? {} : { channel: 'chrome' }),
  launchOptions: {
    args: ci
      ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
      : [
          '--enable-gpu',
          '--ignore-gpu-blocklist',
          // Frames keep coming when the window is covered.
          '--disable-renderer-backgrounding',
          '--disable-backgrounding-occluded-windows',
          '--disable-background-timer-throttling',
        ],
  },
};
// Vite listens on the one address Node finds for `localhost` (here ::1). Firefox tries 127.0.0.1 too, and now and
// then a page, a module or the socket was refused: it is given the address itself.
const { address, family } = await lookup('localhost');
const loopback = family === 6 ? `[${address}]` : address;

/** The specs the other engines run. */
const ENGINE_SPECS = /[\\/](smoke|run)\.spec\.ts$/;

export default defineConfig<GameOptions>({
  testDir: 'specs',
  globalTeardown: './teardown.ts',
  outputDir: join(root, 'test-results'),
  // It catches what hangs, not what is slow: beside other work a page takes half a minute to start and a run goes
  // up to ten times slower (two projects' e2e at once).
  timeout: 900_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  // Spec files side by side on the one dev server; a spec that measures time runs with `-j 1`.
  workers: ci ? 1 : 3,
  reporter: ci
    ? [['list'], ['html', { open: 'never', outputFolder: join(root, 'playwright-report') }]]
    : 'list',
  use: {
    baseURL: `http://localhost:${clientPort}`,
    // Always headless; `E2E_HEADED=1` is the one deliberate way to watch a run.
    headless: !process.env.E2E_HEADED,
  },
  projects: [
    // The reference phone: every spec runs here unless a project is named.
    { name: 'phone', use: { ...chrome, ...touch(390, 844) }, testIgnore: BUILD_SPECS },
    // The smallest screen the game supports.
    { name: 'small', use: { ...chrome, ...touch(360, 640) }, testIgnore: BUILD_SPECS },
    { name: 'sideways', use: { ...chrome, ...touch(844, 390) }, testIgnore: BUILD_SPECS },
    { name: 'tablet', use: { ...chrome, ...touch(820, 1180) }, testIgnore: BUILD_SPECS },
    { name: 'desktop', use: { ...chrome, viewport: { width: 1440, height: 900 } }, testIgnore: BUILD_SPECS },
    { name: 'webgl2', use: { ...chrome, ...touch(390, 844), gl: 'webgl2' }, testIgnore: BUILD_SPECS },
    // The production build on the upright phone: no dev handle, a service worker.
    {
      name: 'build',
      use: { ...chrome, ...touch(390, 844), baseURL: `http://localhost:${previewPort}` },
      testMatch: BUILD_SPECS,
    },
    // The other engines, by name only (`pnpm e2e run --project=firefox`), never in `--all`. Firefox has no mobile
    // emulation, so it is a desk; WebKit is the engine of Safari, not Safari: a real iPhone has the last word.
    {
      name: 'firefox',
      use: {
        browserName: 'firefox',
        baseURL: `http://${loopback}:${clientPort}`,
        viewport: { width: 1440, height: 900 },
      },
      testMatch: ENGINE_SPECS,
    },
    {
      name: 'webkit',
      use: { browserName: 'webkit', ...touch(390, 844) },
      testMatch: ENGINE_SPECS,
    },
  ],
  webServer: [
    ...(servers.includes('build')
      ? [
          {
            command: `pnpm -F @eb/client exec vite build --outDir "${BUILD_DIR}" --emptyOutDir && pnpm -F @eb/client exec vite preview --outDir "${BUILD_DIR}" --port ${previewPort} --strictPort`,
            url: `http://localhost:${previewPort}`,
            reuseExistingServer: false,
            timeout: 300_000,
          },
        ]
      : []),
    ...(servers.includes('dev')
      ? [
          {
            // `--bypass-lock`: Vite 8 refuses a second dev server of the project, and a developer's `pnpm dev`
            // may be running on its own port.
            command: 'pnpm -F @eb/client dev --bypass-lock',
            url: `http://localhost:${clientPort}`,
            reuseExistingServer: false,
            timeout: 60_000,
            env: { CLIENT_PORT: String(clientPort) },
          },
        ]
      : []),
  ],
});
