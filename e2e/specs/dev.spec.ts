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
