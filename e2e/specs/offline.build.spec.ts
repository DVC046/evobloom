// The production build (project `build`, `vite preview`): after one visit a run plays with the network off,
// every file from the service worker; a new version waits for a restart, never shows during a run, and
// takes over whole (docs/systems/client.md#offline). `pnpm e2e offline`.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';
import { BUILD_DIR } from '../playwright.config';

// A build is quick: a click that waits minutes is a notice in the way.
test.describe.configure({ timeout: 180_000 });

/** The first visit: the worker keeps every file; the page is controlled from the next load. */
async function visit(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

/** The versions kept, or none while the page reloads. */
const versions = (page: Page) =>
  page
    .evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('evobloom-')).sort())
    .catch(() => [] as string[]);

test('after one visit a run plays with the network off', async ({ page, context, shot }) => {
  await visit(page);
  await context.setOffline(true);
  const fromNetwork: string[] = [];
  page.on('response', (r) => {
    if (!r.fromServiceWorker() && !r.url().startsWith('data:') && !r.url().startsWith('blob:'))
      fromNetwork.push(r.url());
  });
  await page.reload();
  await expect(page.locator('[data-screen="title"]')).toBeVisible();
  // The 3D chunk and its renderer, from the cache.
  await expect(page.locator('[data-renderer]')).not.toHaveAttribute('data-renderer', /pending|none/, {
    timeout: 30_000,
  });

  await page.getByTestId('play').click();
  await expect(page.locator('[data-screen="run"]')).toBeVisible();
  await expect(page.getByTestId('hud-vitals')).toBeVisible({ timeout: 30_000 });
  // Swim a while: the pool, its organisms and their models all come from the cache.
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(1_500);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(1_500);
  await page.keyboard.up('ArrowLeft');
  await expect(page.getByTestId('hud-vitals')).toBeVisible();
  await shot('offline-run');
  expect(fromNetwork, 'files fetched past the service worker').toEqual([]);
});

test('a new version waits for a restart out of a run, and takes over whole', async ({ page, shot }) => {
  await visit(page);
  const [first] = await versions(page);
  expect(first).toMatch(/^evobloom-[0-9a-f]{12}$/);

  // A new version on the server: the same files under a new name.
  const file = join(BUILD_DIR, 'sw.js');
  const worker = readFileSync(file, 'utf8');
  const old = (first as string).slice('evobloom-'.length);
  const next = `${old.slice(0, 11)}${old.endsWith('0') ? '1' : '0'}`;
  try {
    writeFileSync(file, worker.replace(`'${old}'`, `'${next}'`));
    // In a run the notice waits.
    await page.getByTestId('play').click();
    await expect(page.locator('[data-screen="run"]')).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.update()));
    await expect.poll(() => versions(page)).toHaveLength(2);
    await page.waitForTimeout(500);
    await expect(page.getByTestId('update')).toHaveCount(0);
    // Out of it, it shows; the page still runs on the version it was loaded with.
    await page.reload();
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
    await expect(page.getByTestId('update')).toBeVisible();
    expect(await versions(page)).toEqual(expect.arrayContaining([first, `evobloom-${next}`]));
    await shot('update-notice');
    // Settings has the one row of installing (headless Chrome offers no prompt: it says what the browser can).
    await page.getByTestId('open-settings').click();
    await expect(page.locator('[data-install]')).toBeVisible();
    await page.locator('[data-install]').scrollIntoViewIfNeeded();
    await shot('settings-install');
    await page.getByTestId('back').click();
    await expect(page.getByTestId('update')).toBeVisible();

    await page.getByTestId('update-restart').click();
    await expect.poll(() => versions(page)).toEqual([`evobloom-${next}`]);
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
    await expect(page.getByTestId('update')).toHaveCount(0);
    expect(
      await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.waiting ?? null)),
    ).toBeNull();
  } finally {
    writeFileSync(file, worker);
  }
});
