// The HUD on the running pool (docs/game/13-ui-ux.md#the-hud): it fits every layout with long text too, leaves
// the thumb its place, points at what hunts from out of view, pauses, and does not render with every step.
import type { Page } from '@playwright/test';
import type { RunState } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

const renders = (page: Page) =>
  page.evaluate(() => (window as unknown as { __game: { renders(): number } }).__game.renders());

/** Steps taken so far, 0 before there is a run. */
const steps = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __game?: { world(): { step: number } | null } }).__game?.world()?.step ?? 0,
  );

/** What of the HUD is cut, overlaps its neighbour or stands in the thumb's place. */
const misfits = (page: Page) =>
  page.evaluate(() => {
    const column = document.querySelector('[data-layout="column"]') !== null;
    const floor = innerHeight * (column ? 0.6 : 1);
    const parts = [...document.querySelectorAll('.eb-hud-bar > *')];
    const boxes = parts.map((p) => p.getBoundingClientRect());
    const wrong: string[] = [];
    parts.forEach((p, i) => {
      const a = boxes[i] as DOMRect;
      if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > floor)
        wrong.push(`${p.className} is out`);
      boxes.slice(i + 1).forEach((b, j) => {
        if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
          wrong.push(`${p.className} covers ${parts[i + 1 + j]?.className}`);
      });
    });
    for (const e of document.querySelectorAll('.eb-hud-bar *'))
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')
        wrong.push(`${e.className} clips`);
    return wrong;
  });

for (const lang of ['en', 'qps'])
  test(`the HUD fits (${lang})`, async ({ page, game, shot }) => {
    await game.open({ query: `play=first_pool&lang=${lang}` });
    await expect.poll(() => steps(page), { timeout: 30_000 }).toBeGreaterThan(5);
    await expect(page.getByTestId('hud-objective')).toHaveAttribute('data-step', 'collect_energy');
    expect(await misfits(page)).toEqual([]);
    await shot(`hud-${lang}`);
    // The longest line of the objective, as long as the pseudo-locale makes it.
    await page.getByTestId('hud-objective').evaluate((el) => {
      const line = el.querySelector('span');
      if (line) line.textContent = '⟦Rëáçh thë Gëñësïs Ñôdë~~~~~~~~~⟧';
    });
    expect(await misfits(page)).toEqual([]);
    await page.getByTestId('pause').click();
    await expect(page.getByRole('dialog')).toBeInViewport({ ratio: 1 });
    await shot(`hud-paused-${lang}`);
  });

test('a meal fills the ring and the objective, and React rests between', async ({ page, game, shot }) => {
  // Loading, the first frames' shaders and the swim take most of a minute on a busy machine.
  test.setTimeout(120_000);
  await game.play('first_pool');
  const objective = page.getByTestId('hud-objective');
  const before = await objective.textContent();
  const [from, step] = [await renders(page), (await game.state()).step];
  await game.swimTo({ x: 11, y: 4 });
  await expect(objective).not.toHaveText(before ?? '');
  const taken = (await game.state()).step - step;
  // Ten writes a second are one in six steps; a step more or less at both ends.
  expect((await renders(page)) - from).toBeLessThanOrEqual(taken / 6 + 2);
  await shot('hud-fed');
});

test('the button and Escape pause and resume, a tab that comes back does not', async ({ page, game }) => {
  await game.play('first_pool');
  await page.getByTestId('pause').click();
  await expect(page.getByTestId('resume')).toBeFocused();
  expect((await game.state()).paused).toBe(true);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  expect((await game.state()).paused).toBe(true);
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await game.state()).paused).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeVisible();
  expect((await game.state()).paused).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await game.state()).paused).toBe(false);
  await page.keyboard.press('Escape');
  await page.getByTestId('leave').click();
  await expect.poll(() => game.screen()).toBe('result');
});

/**
 * Sets the run on screen to where the compass shows: the last step far from the goal, or a pool eaten empty but for
 * its farthest food. Through the module the page itself runs; a run that comes there by play is run.spec.ts.
 */
const lead = (page: Page, to: 'goal' | 'food') =>
  page.evaluate(async (target) => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const { food, creature: c, organisms, objective, content } = world;
    for (const o of organisms) o.health = 0;
    if (target === 'goal') {
      objective.done = content.objective.steps.length - 1;
      return;
    }
    const far = (i: number) => (food.x[i] - c.x) ** 2 + (food.y[i] - c.y) ** 2;
    let last = -1;
    food.kinds.forEach((kind: { food: string }, i: number) => {
      if (c.diet.includes(kind.food) && (last < 0 || far(i) > far(last))) last = i;
    });
    food.left.forEach((_: number, i: number) => {
      if (i === last) return;
      food.left[i] = 0;
      food.ready[i] = 1e9;
    });
  }, to);

for (const to of ['food', 'goal'] as const)
  test(`the compass leads to the ${to} out of view`, async ({ page, game, shot }) => {
    const { width, height } = page.viewportSize() as { width: number; height: number };
    await game.play('first_pool');
    await lead(page, to);
    const arrow = page.locator(`[data-compass="${to}"]`);
    await expect(arrow).toBeVisible();
    await expect(page.locator('[data-compass]')).toHaveCount(1);
    await shot(`hud-compass-${to}`);
    const box = await arrow.boundingBox();
    if (!box) throw new Error('no arrow');
    const column = (await page.locator('[data-layout="column"]').count()) > 0;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height * (column ? 0.6 : 1));
  });

/** Round the small hunter's water, where it often gives chase from beyond the sides (seed 4). */
const ROUND = [
  { x: 23, y: 3 },
  { x: 19, y: 9 },
  { x: 23, y: 9 },
  { x: 19, y: 11 },
];

test('an arrow points at a hunter out of view', async ({ page, game, shot }) => {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  test.skip(width > height || width >= 600, 'only the upright phone sees less far than a hunter');
  test.setTimeout(270_000);
  await game.play('first_pool', 4);
  // Measured in the page the moment it shows: a chase may come into view, or end, soon after.
  let seen = false;
  const measured = page
    .waitForFunction(
      () => {
        const r = document.querySelector('[data-threat]')?.getBoundingClientRect();
        return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
      },
      undefined,
      { timeout: 240_000 },
    )
    .then(async (found) => {
      await shot('hud-threat');
      seen = true;
      return found.jsonValue();
    });
  const swim = async () => {
    while (!seen) {
      let state: RunState | null = null;
      for (const cell of ROUND) {
        if (seen) return;
        // It may be eaten under way.
        state = await game.swimTo(cell).catch(() => null);
        // Grown past the hunters' prey (class 1; what it swims through feeds it), only the predator would chase it.
        if (state && state.creature.sizeClass > 1) break;
      }
      // Once the result shows there is no run, or the creature has outgrown the hunters, the loop goes on in a new
      // one, never stops in silence.
      state = await game.state().catch(() => null);
      if (!seen && (!state || state.ended !== null || state.creature.sizeClass > 1))
        await game.play('first_pool', 4).catch(() => null);
    }
  };
  const swimming = swim().catch(() => null);
  const box = await measured;
  if (!box) throw new Error('no arrow');
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(width);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.bottom).toBeLessThanOrEqual(height * 0.6);
  await page.close();
  await swimming;
});
