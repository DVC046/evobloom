// The dev panel: a run saved from the page replays with `pnpm play` to the same hash; hold, step, reaches and homes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '../fixtures/test';

const PLAY = resolve(import.meta.dirname, '..', '..', 'tools', 'scripts', 'play.mjs');

test('a run saved from the page replays in Node to the same hash', async ({ page, game, shot }, testInfo) => {
  await game.open({ query: 'play=first_pool&seed=7&dev' });
  await expect
    .poll(async () => (await game.state().catch(() => null))?.step ?? 0, { timeout: 30_000 })
    .toBeGreaterThan(5);
  await page.keyboard.down('KeyD');
  // Six pages side by side step slowly.
  await expect.poll(async () => (await game.state()).step, { timeout: 30_000 }).toBeGreaterThan(120);
  await page.keyboard.up('KeyD');

  await page.getByTestId('dev-step').click();
  await page.waitForTimeout(100);
  const held = await game.state();
  await page.getByTestId('dev-step').click();
  await expect.poll(async () => (await game.state()).step).toBe(held.step + 1);
  await page.getByTestId('dev-reaches').click();
  await page.getByTestId('dev-homes').click();
  await page.waitForTimeout(200);
  await shot('dev-lines');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('dev-save').click()]);
  const file = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(file);
  const { hash, step } = JSON.parse(readFileSync(file, 'utf8'));
  expect({ hash, step }).toEqual({ hash: (await game.state()).hash, step: held.step + 1 });
  expect(execFileSync(process.execPath, [PLAY, file], { encoding: 'utf8' })).toContain(
    `step ${step} · hash ${hash}`,
  );
});

test('a run with every mutation unlocked replays in Node and in the viewer to one hash', async ({
  page,
  game,
  shot,
}, testInfo) => {
  // Two pages with a pool each; six of them side by side load and step slowly.
  test.setTimeout(240_000);
  const patient = { timeout: 90_000 };
  await game.play('first_pool', 7, 'dev&unlock=all');
  // Folded, the panel leaves the cards free on a small screen.
  await page.getByTestId('dev-open').click();
  await game.feedUntil((state) => (state.events.mutated ?? 0) > 0);
  await page.getByTestId('dev-open').click();
  await page.getByTestId('dev-hold').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('dev-save').click()]);
  const path = testInfo.outputPath(download.suggestedFilename());
  await download.saveAs(path);
  const { hash, step } = JSON.parse(readFileSync(path, 'utf8'));
  expect(execFileSync(process.execPath, [PLAY, path], { encoding: 'utf8' })).toContain(
    `step ${step} · hash ${hash}`,
  );

  await game.open({ query: 'watch' });
  await page.getByTestId('watch-file').setInputFiles(path);
  // Slowly: it must not be at its end before it is held.
  await page.getByTestId('watch-speed-0.25').click();
  await expect
    .poll(async () => (await game.state().catch(() => null))?.step ?? 0, patient)
    .toBeGreaterThan(5);
  await page.getByTestId('watch-hold').click();
  await page.waitForTimeout(100);
  const held = (await game.state()).step;
  await page.getByTestId('watch-step').click();
  await expect.poll(async () => (await game.state()).step, patient).toBe(held + 1);

  await page.getByTestId('watch-speed-4').click();
  // On to the end, back to the middle, and to the end again: the verdict is the same.
  const verdict = page.getByTestId('watch-verdict');
  const scrub = page.getByTestId('watch-scrub');
  await scrub.fill(String(step));
  await expect(verdict).toHaveAttribute('data-same', 'true', patient);
  expect((await game.state()).hash).toBe(hash);
  const middle = Math.floor(step / 2);
  await scrub.fill(String(middle));
  await expect.poll(async () => (await game.state().catch(() => null))?.step, patient).toBe(middle);
  await expect(verdict).toHaveCount(0);
  await page.waitForTimeout(1000);
  await shot('watch');
  await page.getByTestId('watch-hold').click();
  await expect(verdict).toHaveAttribute('data-same', 'true', patient);
  expect((await game.state()).hash).toBe(hash);
});
