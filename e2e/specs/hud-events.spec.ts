// The events on the HUD (docs/game/13-ui-ux.md#the-hud): each one's banner as it warns, out of the thumb's place
// and clear of the bar; the migration's arrow where it will enter; a bloom on screen, and its leftovers gone at its end.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

type Kind = 'bloom' | 'surge' | 'migration';

/**
 * Makes the event of `kind` the next, now; with `near`, puts the creature at its place once it warns. Through the
 * module the page itself runs, like hud.spec.ts's `lead`: when an event comes by play is the director's tests.
 */
const call = (page: Page, kind: Kind) =>
  page.evaluate(async (kind) => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const d = world.director;
    d.events.forEach((e: { effect: { kind: string } }, i: number) => {
      d.readyAt[i] = e.effect.kind === kind ? 0 : 1e9;
    });
    d.nextAt = world.step;
  }, kind);

/** Runs `change` on the event of the pool now (null when there is none), in the page. */
const onEvent = (page: Page, change: 'goThere' | 'endSoon' | 'leftovers') =>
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
    if (change === 'goThere') {
      world.creature.x = now.x;
      world.creature.y = now.y;
    } else now.ends = world.step + 30;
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
    test.setTimeout(120_000);
    await game.play('first_pool');
    await call(page, kind);
    const banner = page.getByTestId('hud-event');
    await expect(banner).toHaveAttribute('data-phase', 'warned');
    await expect(banner.locator('.eb-hud-event-hint')).toBeVisible();
    expect(await misplaced(page)).toEqual([]);
    // Where predators will enter is out of sight: the arrow points there. No other kind has one.
    await expect(page.locator('[data-event-arrow]')).toHaveCount(kind === 'migration' ? 1 : 0);
    // Shot once it has faded in.
    await banner.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    await shot(`hud-event-${kind}`);
    await expect(banner).toHaveAttribute('data-phase', 'begun', { timeout: 30_000 });
    await expect(banner.locator('.eb-hud-event-hint')).toHaveCount(0);
  });

test("a bloom's food lies there while it lasts, and its leftovers are gone at its end", async ({
  page,
  game,
  shot,
}) => {
  test.setTimeout(120_000);
  await game.play('first_pool');
  await call(page, 'bloom');
  const banner = page.getByTestId('hud-event');
  await expect(banner).toHaveAttribute('data-phase', 'warned');
  await onEvent(page, 'goThere');
  await expect(banner).toHaveAttribute('data-phase', 'begun', { timeout: 30_000 });
  await expect.poll(() => onEvent(page, 'leftovers')).toBeGreaterThan(0);
  await shot('hud-event-bloom-begun');
  await onEvent(page, 'endSoon');
  await expect(banner).toHaveCount(0, { timeout: 30_000 });
  expect(await onEvent(page, 'leftovers')).toBe(0);
  await shot('hud-event-bloom-ended');
});
