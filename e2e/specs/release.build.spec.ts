// A release and a rollback on the local static host (docs/systems/release.md): a player of release A, whose profile an
// older version wrote, gets release B, then A again after a rollback, each whole, the profile kept throughout.
// `pnpm e2e release`.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';
import { BUILD_DIR } from '../playwright.config';

const script = new URL('../../tools/scripts/release.mjs', import.meta.url).href;

test.describe.configure({ timeout: 180_000 });

/** A profile as version 2 wrote it: before the lessons. */
const OLD = {
  version: 2,
  settings: {},
  archive: { discovered: [] },
  insight: 42,
  research: [],
  adaptation: null,
  species: [],
  favourite: null,
  counted: ['1:2:3'],
};

const profile = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('eb.profile') ?? 'null')?.profile);

test('a release reaches a player and a rollback takes it back, with the profile kept', async ({
  page,
  shot,
}) => {
  const { deploy, pack, serve } = await import(script);
  const dir = mkdtempSync(join(tmpdir(), 'eb-release-'));
  const releases = join(dir, 'releases');
  /** The build as a release of its own: its name in the page and in the service worker's version. */
  const release = (id: string, version: string) => {
    const build = join(dir, `build-${id}`);
    cpSync(BUILD_DIR, build, { recursive: true });
    const edit = (file: string, from: RegExp, to: string) => {
      const text = readFileSync(join(build, file), 'utf8');
      expect(text).toMatch(from);
      writeFileSync(join(build, file), text.replace(from, to));
    };
    edit('index.html', /<head>/, `<head><meta name="release" content="${id}">`);
    edit('sw.js', /const VERSION = '\w+'/, `const VERSION = '${version}'`);
    pack(build, { id, profile: 3, built: new Date().toISOString() }, releases);
    deploy({ id, releases });
  };
  const onRelease = async (id: string) => {
    await expect(page.locator(`meta[name="release"][content="${id}"]`)).toHaveCount(1);
    await expect(page.locator('[data-screen="title"]')).toBeVisible();
    await expect(page.locator('[data-saves="device"]')).toBeVisible();
    await expect.poll(() => profile(page)).toMatchObject({ version: 3, insight: 42, lessons: [] });
  };
  /** The player comes back, is told of the new version, and restarts on it. */
  const update = async () => {
    await page.reload();
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r?.update()));
    await page.getByTestId('update-restart').click();
  };

  release('a', 'aaaaaaaaaaaa');
  const server = await serve(join(releases, 'live'), 0);
  try {
    const url = `http://localhost:${server.address().port}`;
    // The old profile is there before the game ever runs.
    await page.addInitScript((old) => {
      if (localStorage.getItem('eb.profile') === null)
        localStorage.setItem('eb.profile', JSON.stringify({ save: 'old', rev: 5, profile: old }));
    }, OLD);
    await page.goto(url);
    await onRelease('a');
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);

    release('b', 'bbbbbbbbbbbb');
    await update();
    await onRelease('b');
    await shot('release-b');

    expect(deploy({ previous: true, releases }).id).toBe('a');
    await update();
    await onRelease('a');
  } finally {
    server.closeAllConnections();
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
