// What lives in the pool, on screen (M1.C1): food, organisms and the Genesis Node drawn within the draw-call
// budget, and a warning that shows on the one that warns.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Seen {
  id: string;
  x: number;
  y: number;
  health: number;
  phase: string;
  since: number;
}
type Handle = {
  __game: { world(): { step: number; creature: { x: number; y: number }; organisms: Seen[] } | null };
};

/** Where the predator lives, in the sample. */
const DEN = { x: 8, y: 24 };

/** Holds the run still: a hidden tab pauses it, and the canvas goes on drawing. */
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('food and organisms are drawn within the budget', async ({ game, page, shot }) => {
  await game.play('first_pool', 1);
  const run = await page.evaluate(() => (window as unknown as Handle).__game.world());
  expect(run?.organisms.length).toBeGreaterThan(10);
  await expect.poll(async () => (await game.renderer()).frames).toBeGreaterThan(30);
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);
  test.info().annotations.push({ type: 'draw calls', description: `${calls} of ${budget}` });
  await shot('life-start');
});

test('a warning shows on the one that warns', async ({ game, page, shot }) => {
  test.setTimeout(120_000);
  await game.play('first_pool', 1);
  // Toward the predator's den: whatever hunts on the way warns first.
  const swim = game.swimTo(DEN).catch(() => null);
  await page.waitForFunction(
    () => {
      const run = (window as unknown as Handle).__game.world();
      if (!run) return false;
      const { creature: c } = run;
      return run.organisms.some(
        // Some way into its warning, where the jaw is out and lit: the shortest warns 36 steps.
        (o) =>
          o.health > 0 &&
          o.phase === 'warn' &&
          run.step - o.since >= 18 &&
          Math.hypot(o.x - c.x, o.y - c.y) < 5,
      );
    },
    null,
    { timeout: 90_000, polling: 'raf' },
  );
  await hide(page, true);
  await page.waitForTimeout(200);
  await shot('life-warning');
  await hide(page, false);
  await swim;
});
