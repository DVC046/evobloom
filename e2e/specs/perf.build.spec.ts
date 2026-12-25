// What the production build costs (M5.D2, docs/systems/performance.md#opening-a-run): what a first visit downloads and
// what the whole game weighs, compressed; how a run opens from the title, frame by frame; whether it holds 30 fps with the
// processor 4 times slower. On `vite preview` of a build (project `build`), no service worker: it would fetch every
// file beside the page. Measures time: run it alone, `pnpm e2e perf.build -j 1`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';
import { BUILD_DIR } from '../playwright.config';

test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 180_000 });

/** The budgets of the card's "done when", compressed (gzip), in bytes. */
const FIRST_LOAD = 1.5e6;
const WHOLE_GAME = 4e6;
/** No frame as long as this while a run opens; the time it is watched after Play. */
const OPENING_FRAME_MS = 200;
const WATCHED_MS = 6_000;

const gzipped = (file: string) => gzipSync(readFileSync(join(BUILD_DIR, file)), { level: 9 }).length;
const kB = (bytes: number) => `${Math.round(bytes / 1000)} kB`;

/** The title, its scene drawn: the 3D chunk and the renderer are in. */
async function title(page: Page, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await expect(page.locator('[data-screen="title"]')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-renderer]')).not.toHaveAttribute('data-renderer', 'pending', {
    timeout: 30_000,
  });
}

test('a first visit downloads under 1.5 MB, the whole game is under 4 MB, compressed', async ({ page }) => {
  const fetched = new Set<string>();
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (url.origin === new URL(page.url() || r.url()).origin) fetched.add(url.pathname);
  });
  await title(page);
  await page.waitForLoadState('networkidle');
  const files = readdirSync(BUILD_DIR, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => relative(BUILD_DIR, join(d.parentPath, d.name)).replaceAll('\\', '/'))
    .filter((f) => !f.endsWith('.map'));
  const served = (path: string) => (path === '/' ? 'index.html' : path.slice(1));
  const first = [...fetched].map(served).filter((f) => files.includes(f));
  const firstBytes = first.reduce((sum, f) => sum + gzipped(f), 0);
  const wholeBytes = files.reduce((sum, f) => sum + gzipped(f), 0);
  const largest = files
    .map((f) => ({ f, b: gzipped(f) }))
    .sort((a, b) => b.b - a.b)
    .slice(0, 3)
    .map(({ f, b }) => `${f} ${kB(b)}`);
  const description = `first visit ${kB(firstBytes)} in ${first.length} files; the game ${kB(wholeBytes)} in ${files.length}; largest: ${largest.join(', ')}`;
  test.info().annotations.push({ type: 'downloads', description });
  console.log(`downloads: ${description}`);
  expect(firstBytes).toBeLessThan(FIRST_LOAD);
  expect(wholeBytes).toBeLessThan(WHOLE_GAME);
});

for (const [name, short, use] of [
  ['the upright phone', 'phone', {}],
  [
    'a desktop',
    'desktop',
    { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, hasTouch: false, isMobile: false },
  ],
] as const) {
  test.describe(name, () => {
    test.use(use);
    test(`a run opens with no frame over ${OPENING_FRAME_MS} ms`, async ({ page, shot }) => {
      // Every animation frame's time, and when Play was pressed.
      await page.addInitScript(() => {
        const w = window as unknown as { __frames: number[]; __play: number };
        w.__frames = [];
        const each = (now: number) => {
          w.__frames.push(now);
          requestAnimationFrame(each);
        };
        requestAnimationFrame(each);
        addEventListener('pointerdown', (e) => (w.__play ||= e.timeStamp), { capture: true });
      });
      await title(page, '?seed=7');
      await page.waitForTimeout(1_000);
      await page.getByTestId('play').click();
      await expect(page.getByTestId('hud-vitals')).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(WATCHED_MS);
      const { play, frames, prepared } = await page.evaluate(() => {
        const w = window as unknown as { __frames: number[]; __play: number };
        const canvas = document.querySelector('[data-screen="run"] canvas') as HTMLCanvasElement | null;
        return { play: w.__play, frames: w.__frames, prepared: canvas?.dataset.prepared ?? null };
      });
      const after = frames.filter((t) => t >= play);
      const gaps = after.slice(1).map((t, i) => t - (after[i] as number));
      const longest = Math.max(...gaps);
      // Smooth from the end of the last frame over 50 ms.
      const lastLong = after.findLastIndex((t, i) => i > 0 && t - (after[i - 1] as number) > 50);
      const smooth = lastLong < 0 ? 0 : (after[lastLong] as number) - play;
      const long = gaps.filter((g) => g > 50).map(Math.round);
      const description = `longest frame ${Math.round(longest)} ms, smooth ${Math.round(smooth)} ms after Play; frames over 50 ms: ${long.join(', ') || 'none'}; shaders prepared in ${prepared ?? '?'} ms`;
      test.info().annotations.push({ type: 'opening', description });
      console.log(`opening (${name}): ${description}`);
      await shot(`perf-opening-${short}`);
      expect(longest).toBeLessThan(OPENING_FRAME_MS);
    });
  });
}

/** A run as it comes, the processor this many times slower (Chrome's throttling), watched this long once it is smooth. */
const SLOWED = 4;
const SLOWED_MS = 10_000;
/** The time the automatic quality takes to step down to what the slowed processor holds. */
const SETTLING_MS = 8_000;
/** 30 frames a second: the median frame within it. */
const SLOWED_FRAME_MS = 1000 / 30;

test(`a run holds 30 fps with the processor ${SLOWED} times slower`, async ({ page, shot }) => {
  await title(page, '?seed=7');
  await page.getByTestId('play').click();
  await expect(page.getByTestId('hud-vitals')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('[data-screen="run"] canvas[data-prepared]')).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(1_500);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: SLOWED });
  // The automatic quality takes its steps (quality/governor.ts: some 5 s), then every frame while the creature swims a
  // square by the keys.
  await page.waitForTimeout(SETTLING_MS);
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[] };
    w.__frames = [];
    const each = (now: number) => {
      w.__frames.push(now);
      requestAnimationFrame(each);
    };
    requestAnimationFrame(each);
  });
  for (const key of ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(SLOWED_MS / 4);
    await page.keyboard.up(key);
  }
  const { frames, ratio } = await page.evaluate(() => ({
    frames: (window as unknown as { __frames: number[] }).__frames,
    ratio: (() => {
      const canvas = document.querySelector('[data-screen="run"] canvas') as HTMLCanvasElement | null;
      return canvas ? Math.round((canvas.width / canvas.clientWidth) * 100) / 100 : 0;
    })(),
  }));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const gaps = frames
    .slice(1)
    .map((t, i) => t - (frames[i] as number))
    .sort((a, b) => a - b);
  const at = (share: number) =>
    Math.round(gaps[Math.min(gaps.length - 1, Math.ceil(share * gaps.length) - 1)] ?? 0);
  const median = gaps[Math.floor(gaps.length / 2)] ?? Infinity;
  const fps = Math.round((1000 * gaps.length) / ((frames.at(-1) ?? 0) - (frames[0] ?? 0)));
  const description = `${gaps.length} frames, ${fps} fps; median ${Math.round(median * 10) / 10} ms, 95 % within ${at(0.95)}, 99 % within ${at(0.99)}, longest ${at(1)}; pixel ratio ${ratio}`;
  test.info().annotations.push({ type: 'slowed', description });
  console.log(`slowed ${SLOWED}×: ${description}`);
  await shot('perf-slowed');
  expect(median).toBeLessThanOrEqual(SLOWED_FRAME_MS);
});
