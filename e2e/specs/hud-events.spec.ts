// The events on the HUD (docs/game/13-ui-ux.md#the-hud): each one's banner as it warns, out of the thumb's place
// and clear of the bar; the migration's arrow where it will enter; a bloom on screen, and its leftovers gone at its end.
import type { Page } from '@playwright/test';
import { callEvent, calm, goToEvent, keepBeside } from '../fixtures/stage';
import { expect, test } from '../fixtures/test';

/** Runs `change` on the event of the pool now (null when there is none), in the page. */
const onEvent = (page: Page, change: 'endSoon' | 'leftovers') =>
  page.evaluate(async (change) => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const { now, larder } = world.director;
    if (change === 'leftovers') {
      // What lies in the places kept for the bloom: none once it is over.
      const index = world.director.events.findIndex(
        (e: { effect: { kind: string } }) => e.effect.kind === 'bloom',
      );
      const to = larder[index + 1] ?? world.food.left.length;
      let left = 0;
      for (let i = larder[index]; i < to; i++) left += world.food.left[i];
      return left;
    }
    if (!now) return null;
    now.ends = world.step + 30;
    return 0;
  }, change);

/** The banner within the window, above the thumb's 40 % on the upright phone, and clear of the bar's parts. */
const misplaced = (page: Page) =>
  page.evaluate(() => {
    const banner = document.querySelector('[data-testid="hud-event"]')?.getBoundingClientRect();
    if (!banner) return ['no banner'];
    const column = document.querySelector('[data-layout="column"]') !== null;
    const floor = innerHeight * (column ? 0.6 : 1);
    const wrong: string[] = [];
    if (banner.left < 0 || banner.top < 0 || banner.right > innerWidth || banner.bottom > floor)
      wrong.push('out');
    for (const part of document.querySelectorAll('.eb-hud-vitals, .eb-hud-objective, .eb-hud-pause')) {
      const b = part.getBoundingClientRect();
      if (banner.left < b.right && b.left < banner.right && banner.top < b.bottom && b.top < banner.bottom)
        wrong.push(`covers ${part.className}`);
    }
    return wrong;
  });

for (const kind of ['bloom', 'surge', 'migration'] as const)
  test(`the ${kind} warns on the HUD`, async ({ page, game, shot }) => {
    await game.play('first_pool');
    // Held a little way into its warning: looked for late under load, the warning was over.
    await game.hold();
    await callEvent(page, kind);
    await game.runOn(30);
    const banner = page.getByTestId('hud-event');
    await expect(banner).toHaveAttribute('data-phase', 'warned');
    await expect(banner.locator('.eb-hud-event-hint')).toBeVisible();
    expect(await misplaced(page)).toEqual([]);
    // Where predators will enter is out of sight: the arrow points there. No other kind has one.
    await expect(page.locator('[data-event-arrow]')).toHaveCount(kind === 'migration' ? 1 : 0);
    // Shot once it has faded in.
    await banner.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await shot(`hud-event-${kind}`);
    await game.unpace();
    await expect(banner).toHaveAttribute('data-phase', 'begun', { timeout: 30_000 });
    await expect(banner.locator('.eb-hud-event-hint')).toHaveCount(0);
  });

test("a bloom's food lies there while it lasts, and its leftovers are gone at its end", async ({
  page,
  game,
  shot,
}) => {
  await game.play('first_pool');
  await game.hold();
  await callEvent(page, 'bloom');
  await game.runOn(30);
  const banner = page.getByTestId('hud-event');
  await expect(banner).toHaveAttribute('data-phase', 'warned');
  await goToEvent(page);
  await game.unpace();
  await expect(banner).toHaveAttribute('data-phase', 'begun', { timeout: 30_000 });
  await expect.poll(() => onEvent(page, 'leftovers')).toBeGreaterThan(0);
  await shot('hud-event-bloom-begun');
  await onEvent(page, 'endSoon');
  await expect(banner).toHaveCount(0, { timeout: 30_000 });
  expect(await onEvent(page, 'leftovers')).toBe(0);
  await shot('hud-event-bloom-ended');
});

test("a rare find is named over its place, and an offer hides the event's banner", async ({
  page,
  game,
  shot,
}) => {
  await game.play('first_pool', 51);
  await game.hold();
  await calm(page);
  // With this seed the surge brings the rare swimmer (it may bring none).
  await callEvent(page, 'surge');
  await game.unpace();
  await game.waitFor('event_started');
  const label = page.getByTestId('hud-find');
  await keepBeside(page, 'prism_swimmer', 240);
  await expect(label).toBeVisible({ timeout: 30_000 });
  await game.hold();
  await label.evaluate((el) =>
    Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished.catch(() => undefined))),
  );
  await shot('hud-find');
  const inside = await label.evaluate((el) => {
    const b = el.getBoundingClientRect();
    return b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight;
  });
  expect(inside).toBe(true);

  const banner = page.getByTestId('hud-event');
  await expect(banner).toBeVisible();
  await page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    world.creature.energy = world.body.evolveAt[0];
  });
  await game.unpace();
  await expect.poll(async () => (await game.state()).offer !== null, { timeout: 30_000 }).toBe(true);
  await expect(banner).toHaveCount(0);
  await shot('hud-event-offer');
  await game.choose(0);
  await expect(banner).toBeVisible();
});
