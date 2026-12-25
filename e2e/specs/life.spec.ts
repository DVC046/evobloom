// What lives in the pool, on screen (M1.C1): food, organisms and the Genesis Node drawn within the draw-call
// budget, and a warning that shows on the one that warns.
import type { Page } from '@playwright/test';
import { film } from '../fixtures/film';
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
  await game.play('first_pool', 1);
  // The page itself holds the run in the frame that shows a warning, and watches before the swim begins: a look
  // or a hold sent from here comes late under load, when the warning is over.
  await page.evaluate(() => {
    const view = window as unknown as Handle & { __warned?: boolean };
    const look = () => {
      const run = view.__game.world();
      const c = run?.creature;
      const warns = run?.organisms.some(
        // Some way into its warning, where the jaw is out and lit: the shortest warns 36 steps.
        (o) =>
          c &&
          o.health > 0 &&
          o.phase === 'warn' &&
          run.step - o.since >= 18 &&
          Math.hypot(o.x - c.x, o.y - c.y) < 5,
      );
      if (!warns) {
        requestAnimationFrame(look);
        return;
      }
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
      document.dispatchEvent(new Event('visibilitychange'));
      view.__warned = true;
    };
    look();
  });
  // Toward the predator's den: whatever hunts on the way warns first.
  const swim = game.swimTo(DEN).catch(() => null);
  await page.waitForFunction(() => (window as unknown as { __warned?: boolean }).__warned, null, {
    timeout: 90_000,
  });
  await page.waitForTimeout(200);
  await shot('life-warning');
  await hide(page, false);
  await swim;
});

test('the creature shows in the light of the closed Genesis Node', async ({ game, shot }) => {
  const { map } = await game.play('first_pool', 1);
  // Behind the node, as the camera stands: its petals are between.
  await game.swimTo({ x: map.goal.x, y: map.goal.y - 1 });
  await shot('life-node');
});

/** Left alone at the start with this seed, the predator bites a small hunter south of the start at this step. */
const BITE = { seed: 33, step: 396 };

test('a hurt organism flashes', async ({ game, page, shot }) => {
  // Upright and tall, so that the bite is in view.
  await page.setViewportSize({ width: 390, height: 1200 });
  await game.play('first_pool', BITE.seed);
  const place = { x: 0.5, y: 0.78, side: 0.8, from: BITE.step - 6 };
  const strip = await film(page, 24, 1, async () => {}, place);
  expect(strip.drawn).toBe(24);
  expect((await game.effects()).shown.fx_hurt).toBeGreaterThan(0);
  await shot('life-hurt', strip);
});

/** Living organisms within this many u of one another count as one crowd. */
const CROWD = 5;

test('a crowded pool is drawn within the budget', async ({ game, page, shot }) => {
  await game.play('first_pool', 1);
  // Its cells divide every ten seconds or so: a while in, the pool is fuller than at its start.
  await page.waitForFunction(() => ((window as unknown as Handle).__game.world()?.step ?? 0) >= 1200, null, {
    timeout: 120_000,
  });
  const run = await page.evaluate(() => (window as unknown as Handle).__game.world());
  const living = (run?.organisms ?? []).filter((o) => o.health > 0);
  const near = (o: Seen) => living.filter((p) => Math.hypot(p.x - o.x, p.y - o.y) < CROWD).length;
  const crowd = living.reduce((best, o) => (near(o) > near(best) ? o : best));
  test.info().annotations.push({ type: 'crowd', description: `${near(crowd)} of ${living.length} alive` });
  await game.swimTo(
    { x: Math.floor(crowd.x), y: Math.floor(crowd.y) },
    {
      until: (s) => Math.hypot(s.creature.x - crowd.x, s.creature.y - crowd.y) < CROWD / 2,
    },
  );
  // The frame time while it runs, for the record (client.md#what-a-frame-costs); then held still for the shot.
  const { frameMs } = await game.renderer();
  test.info().annotations.push({ type: 'frame-ms', description: frameMs.toFixed(1) });
  await hide(page, true);
  await page.waitForTimeout(200);
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);
  test.info().annotations.push({ type: 'draw calls', description: `${calls} of ${budget}` });
  await shot('life-crowd');
  await hide(page, false);
});
