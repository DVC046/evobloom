// The run on the sample pool: swum from the start to the goal by touch and by keys, steered by the mouse
// through the camera, paused by a hidden tab, and gone without a trace when it is left.
import type { Page } from '@playwright/test';
import { film } from '../fixtures/film';
import { expect, test } from '../fixtures/test';

interface WorldView {
  step: number;
  paused: boolean;
  creature: { x: number; y: number; vx: number; vy: number };
  map: { start: { x: number; y: number }; goal: { x: number; y: number } };
}

const world = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { world(): WorldView | null } }).__game.world());

/** Waits in the page, frame by frame, until the creature's `axis` has passed `value`. */
const passes = (page: Page, axis: 'x' | 'y', sign: 1 | -1, value: number) =>
  page.waitForFunction(
    ({ axis, sign, value }) => {
      const w = (window as unknown as { __game: { world(): WorldView | null } }).__game.world();
      return w !== null && (w.creature[axis] - value) * sign >= 0;
    },
    { axis, sign, value },
    { timeout: 30_000 },
  );

/** From the start east through the basin, south through its door, back west to the goal. */
const WAY = [
  { axis: 'x', sign: 1, value: 24.2 },
  { axis: 'y', sign: 1, value: 23.2 },
  { axis: 'x', sign: -1, value: 23.8 },
] as const;

async function atGoal(page: Page) {
  const w = await world(page);
  if (!w) throw new Error('no run');
  expect(Math.hypot(w.creature.x - w.map.goal.x - 0.5, w.creature.y - w.map.goal.y - 0.5)).toBeLessThan(1.5);
}

test('a thumb swims the pool from end to end', async ({ page, game, shot, hasTouch }) => {
  test.skip(!hasTouch, 'a touch screen');
  await game.open({ query: 'play=first_pool' });
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(5);
  await shot('run-start');

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const from = { x: Math.round(width / 2), y: Math.round(height * 0.7) };
  await touch('touchStart', from);
  for (const leg of WAY) {
    await touch('touchMove', { ...from, [leg.axis]: from[leg.axis] + 60 * leg.sign });
    if (leg.axis === 'y') await shot('run-stick');
    await passes(page, leg.axis, leg.sign, leg.value);
  }
  await touch('touchEnd');
  await atGoal(page);
  await shot('run-goal');
});

test('the keys swim it from end to end', async ({ page, game, shot, hasTouch }) => {
  await game.open({ query: 'play=first_pool' });
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(5);
  if (!hasTouch) await shot('run-start');
  for (const leg of WAY) {
    const key = leg.axis === 'y' ? 'KeyS' : leg.sign > 0 ? 'KeyD' : 'ArrowLeft';
    await page.keyboard.down(key);
    await passes(page, leg.axis, leg.sign, leg.value);
    await page.keyboard.up(key);
  }
  await atGoal(page);
  if (!hasTouch) await shot('run-goal');
});

test('the creature swims, turns and stops alive', async ({ page, game, shot }) => {
  await game.open({ query: 'play=first_pool' });
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(30);
  const strip = await film(page, 40, 3, async () => {
    for (const key of ['KeyD', 'KeyS', 'KeyA']) {
      await page.keyboard.down(key);
      await page.waitForTimeout(400);
      await page.keyboard.up(key);
    }
  });
  await shot('run-alive', strip);
  expect(strip.drawn).toBe(40);
});

test('the held mouse steers to a place in the pool', async ({ page, game }) => {
  await game.open({ query: 'play' });
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(5);
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const from = await world(page);
  await page.mouse.move(width / 2, height * 0.9);
  await page.mouse.down();
  await passes(page, 'y', 1, (from?.creature.y ?? 0) + 1);
  await page.mouse.up();
  const to = await world(page);
  expect(Math.abs((to?.creature.x ?? 0) - (from?.creature.x ?? 0))).toBeLessThan(0.1);
});

test('a hidden tab pauses the run', async ({ page, game }) => {
  await game.open({ query: 'play' });
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(5);
  const hide = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  const before = await world(page);
  expect(before?.paused).toBe(true);
  const { frames } = await game.renderer();
  await expect.poll(async () => (await game.renderer()).frames).toBeGreaterThan(frames + 10);
  expect((await world(page))?.step).toBe(before?.step);
  await hide(false);
  await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(before?.step ?? 0);
});

test('leaving and coming back leaks nothing', async ({ page, game }) => {
  // The development server's hot reload keeps every root React ever made; without it, only what we keep is left.
  await page.addInitScript(() => {
    Object.assign(window, { __REACT_DEVTOOLS_GLOBAL_HOOK__: { isDisabled: true } });
  });
  await game.open({ query: 'play' });
  const cdp = await page.context().newCDPSession(page);
  const { result: proto } = await cdp.send('Runtime.evaluate', { expression: 'HTMLCanvasElement.prototype' });
  /** One visit to the run and back to settings, which has no canvas; then what is still alive. */
  const visit = async () => {
    await page.evaluate(() =>
      (window as unknown as { __game: { flow: { getState(): { go(s: string): void } } } }).__game.flow
        .getState()
        .go('run'),
    );
    await expect.poll(async () => (await world(page))?.step ?? 0).toBeGreaterThan(5);
    await page.evaluate(() =>
      (window as unknown as { __game: { flow: { getState(): { go(s: string): void } } } }).__game.flow
        .getState()
        .go('settings'),
    );
    await expect(page.locator('canvas')).toHaveCount(0);
    expect(await world(page)).toBeNull();
  };
  const alive = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { objects } = await cdp.send('Runtime.queryObjects', {
      prototypeObjectId: proto.objectId as string,
    });
    const { result } = await cdp.send('Runtime.callFunctionOn', {
      objectId: objects.objectId as string,
      functionDeclaration: 'function () { return this.length; }',
    });
    await cdp.send('Runtime.releaseObject', { objectId: objects.objectId as string });
    const { jsEventListeners } = await cdp.send('Memory.getDOMCounters');
    return { canvases: result.value as number, listeners: jsEventListeners };
  };
  await visit();
  await visit();
  // The canvas's library keeps the last root it drew; what counts is that five more visits add nothing.
  let settled = { canvases: 0, listeners: 0 };
  await expect
    .poll(async () => {
      settled = await alive();
      return settled.canvases;
    })
    .toBeLessThanOrEqual(2);
  for (let i = 0; i < 5; i++) await visit();
  await expect.poll(async () => (await alive()).canvases).toBeLessThanOrEqual(settled.canvases);
  await expect.poll(async () => (await alive()).listeners).toBeLessThanOrEqual(settled.listeners);
});
