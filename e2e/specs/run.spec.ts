// The run on the sample pool: swum from the start to the goal by touch and by keys, steered by the mouse
// through the camera, paused by a hidden tab, gone without a trace when it is left; and played to its end, won
// at the Genesis Node and lost in the den, each replayed in Node to the same hash.
import type { Page } from '@playwright/test';
import type { RunState } from '../fixtures/driver';
import { film } from '../fixtures/film';
import { canDrag } from '../fixtures/hands';
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

interface WorldView {
  step: number;
  paused: boolean;
  creature: { x: number; y: number; vx: number; vy: number };
  map: { start: { x: number; y: number }; goal: { x: number; y: number } };
  /** The mutation ids the offer draws from. */
  pool: string[];
  /** The open offer: the run waits for its card. */
  offer: { id: string }[] | null;
  ended: string | null;
}

const world = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { world(): WorldView | null } }).__game.world());

/**
 * Waits until the run has passed `step`. Loading and the first frames' shaders take 2 to 5 s on an idle
 * machine, more with specs side by side (other projects' e2e on the same machine: past half a minute).
 */
const started = (page: Page, step = 5) =>
  expect.poll(async () => (await world(page))?.step ?? 0, { timeout: 60_000 }).toBeGreaterThan(step);

/**
 * Watches in the page, frame by frame, until the creature's `axis` has passed `value` (true), or an offer
 * opened or the run ended on the way (false): slow under load, it may bite enough food to evolve. Resolves
 * once the watch runs, with the wait for its end: call it before the key or the finger goes down (sent after
 * it, the watch came a second late under load and the creature swam 2.8 u past the goal). A held `key` is let
 * go in the page in the frame that passes: Playwright's own key-up came late too. A finger cannot be lifted
 * from the page: where `GameDriver.pace` is on, the run is held in that frame instead, until the finger is up
 * (lifted 3 s late it swam 12 u too far).
 */
const passes = async (
  page: Page,
  axis: 'x' | 'y',
  sign: 1 | -1,
  value: number,
  { key }: { key?: string } = {},
): Promise<() => Promise<boolean>> => {
  await page.evaluate(
    ({ axis, sign, value, key }) => {
      const view = window as unknown as {
        __game: { world(): WorldView | null };
        __pace?: { limit: number };
        __passes?: 'passed' | 'stopped' | null;
      };
      view.__passes = null;
      const look = () => {
        const w = view.__game.world();
        if (w?.offer || w?.ended) {
          view.__passes = 'stopped';
        } else if (w === null || (w.creature[axis] - value) * sign < 0) {
          requestAnimationFrame(look);
        } else {
          if (view.__pace) view.__pace.limit = 0;
          if (key) window.dispatchEvent(new KeyboardEvent('keyup', { code: key }));
          view.__passes = 'passed';
        }
      };
      look();
    },
    { axis, sign, value, key },
  );
  return async () => {
    const end = await page.waitForFunction(
      () => (window as unknown as { __passes?: string | null }).__passes,
      undefined,
      { timeout: 30_000 },
    );
    return (await end.jsonValue()) === 'passed';
  };
};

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
  test.skip(!hasTouch || !canDrag(page), 'a touch screen, and a finger that can be dragged');
  await game.open({ query: 'play=first_pool&seed=1' });
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);
  await started(page);
  await shot('run-start');
  await game.pace();

  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const from = { x: Math.round(width / 2), y: Math.round(height * 0.7) };
  for (const leg of WAY) {
    for (let shown = false; ; ) {
      const passed = await passes(page, leg.axis, leg.sign, leg.value);
      await touch('touchStart', from);
      await touch('touchMove', { ...from, [leg.axis]: from[leg.axis] + 60 * leg.sign });
      if (leg.axis === 'y' && !shown) await shot('run-stick');
      shown = true;
      const there = await passed();
      await touch('touchEnd');
      await game.unpace();
      if (there) break;
      expect((await world(page))?.ended ?? null, 'the run goes on').toBeNull();
      // Not the tail: its burst after the turn would carry the creature past the goal.
      const offer = (await world(page))?.offer ?? [];
      await game.choose(
        Math.max(
          0,
          offer.findIndex((card) => card.id !== 'propulsion_tail'),
        ),
      );
    }
  }
  await atGoal(page);
  await shot('run-goal');
});

test('the keys swim it from end to end', async ({ page, game, shot, hasTouch }) => {
  await game.open({ query: 'play=first_pool&seed=1' });
  await started(page);
  if (!hasTouch) await shot('run-start');
  for (const leg of WAY) {
    const key = leg.axis === 'y' ? 'KeyS' : leg.sign > 0 ? 'KeyD' : 'ArrowLeft';
    const passed = await passes(page, leg.axis, leg.sign, leg.value, { key });
    await page.keyboard.down(key);
    await passed();
    await page.keyboard.up(key);
  }
  await atGoal(page);
  if (!hasTouch) await shot('run-goal');
});

test('the creature swims, turns and stops alive', async ({ page, game, shot }) => {
  await game.open({ query: 'play=first_pool&seed=1' });
  await started(page, 30);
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
  await game.open({ query: 'play&seed=1' });
  await started(page);
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const from = await world(page);
  await page.mouse.move(width / 2, height * 0.9);
  const passed = await passes(page, 'y', 1, (from?.creature.y ?? 0) + 1);
  await page.mouse.down();
  await passed();
  await page.mouse.up();
  const to = await world(page);
  expect(Math.abs((to?.creature.x ?? 0) - (from?.creature.x ?? 0))).toBeLessThan(0.1);
});

test('only ?unlock=all puts the research mutations in the pool', async ({ page, game }) => {
  const research = ['camouflage_skin', 'electric_membrane'];
  await game.open({ query: 'play&seed=1&fresh' });
  await started(page);
  const fresh = (await world(page))?.pool ?? [];
  expect(fresh).toContain('propulsion_tail');
  for (const id of research) expect(fresh).not.toContain(id);
  await game.open({ query: 'play&seed=1&fresh&unlock=all' });
  await started(page);
  expect((await world(page))?.pool).toEqual(expect.arrayContaining(research));
});

test('a hidden tab pauses the run', async ({ page, game }) => {
  await game.open({ query: 'play&seed=1' });
  await started(page);
  const hide = (hidden: boolean) =>
    page.evaluate((h) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  const before = await world(page);
  expect(before?.paused).toBe(true);
  const { frames } = await game.renderer();
  // The scene draws on while the run stands, but under load one frame may take seconds (its shaders compile on
  // screen, debt.md): it is given as long as a run's start (`GameDriver.past`).
  const patient = { timeout: 30_000 };
  await expect.poll(async () => (await game.renderer()).frames, patient).toBeGreaterThan(frames + 10);
  expect((await world(page))?.step).toBe(before?.step);
  await hide(false);
  await expect.poll(async () => (await world(page))?.step ?? 0, patient).toBeGreaterThan(before?.step ?? 0);
});

test('leaving and coming back leaks nothing', async ({ page, game, browserName }) => {
  test.skip(browserName !== 'chromium', "counts what is alive through Chrome's debugger");
  // The development server's hot reload keeps every root React ever made; without it, only what we keep is left.
  await page.addInitScript(() => {
    Object.assign(window, { __REACT_DEVTOOLS_GLOBAL_HOOK__: { isDisabled: true } });
  });
  await game.open({ query: 'play&seed=1' });
  const cdp = await page.context().newCDPSession(page);
  const { result: proto } = await cdp.send('Runtime.evaluate', { expression: 'HTMLCanvasElement.prototype' });
  /** One visit to the run and back to settings, which has no canvas; then what is still alive. */
  const visit = async () => {
    await page.evaluate(() =>
      (window as unknown as { __game: { flow: { getState(): { go(s: string): void } } } }).__game.flow
        .getState()
        .go('run'),
    );
    await started(page);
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

/** With this seed a greedy feeder grows, evolves three times and wakes the Node soonest: about 2,400 steps, at most 3,700. */
const WIN = 15;
/** Where the predator lives, and the seed where it takes a creature that swims there soonest: about 1,500 steps in all. */
const DEN = { x: 8, y: 24, seed: 14 };
const ended = (state: RunState) => state.ended !== null;

test('a run grows, evolves three times and wakes the Genesis Node', async ({ game, page, shot }) => {
  const { map } = await game.play('first_pool', WIN);
  // Food first: enough energy and three evolutions bring the Node's step.
  // The hundredth energy opens an offer too: a thumb put down to swim on while it stands would tap a card.
  let state = await game.feedUntil((s) => s.objective?.kind === 'reach_goal' && s.offer === null);
  expect(state.creature.energy).toBeGreaterThanOrEqual(100);
  expect(state.events.mutated ?? 0).toBeGreaterThanOrEqual(3);
  expect(state.creature.sizeClass).toBeGreaterThan(1);
  expect(state.events.grew ?? 0).toBeGreaterThan(0);
  await shot('run-grown');
  // Then into the Node's light, to stay until it wakes.
  state = await game.swimTo(map.goal, { until: ended });
  state = await game.waitFor('run_ended');
  expect(state.ended).toBe('goal');
  expect(state.events.objective_step).toBe(3);

  await expect.poll(() => game.screen(), { timeout: 10_000 }).toBe('result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'goal');
  await expect(page.getByTestId('result-mutations').locator('li')).not.toHaveCount(0);
  await shot('run-won');
  const played = await game.left();
  expect(played).toMatchObject({ seed: WIN, step: state.step, hash: state.hash });
  expect(replay(played)).toEqual({ step: state.step, hash: state.hash });
});

test('a run that waits in the den dies to the predator', async ({ game, page, shot }) => {
  await game.play('first_pool', DEN.seed);
  await game.swimTo(DEN, { until: ended });
  const state = await game.waitFor('run_ended');
  expect(state.ended).toBe('died');
  expect(state.creature.health).toBe(0);
  expect(state.events.damaged ?? 0).toBeGreaterThan(0);

  await expect.poll(() => game.screen(), { timeout: 10_000 }).toBe('result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'died');
  await shot('run-died');
  const played = await game.left();
  expect(played).toMatchObject({ seed: DEN.seed, step: state.step, hash: state.hash });
  expect(replay(played)).toEqual({ step: state.step, hash: state.hash });
});
