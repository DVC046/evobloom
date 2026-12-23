// The mutation choice (docs/game/13-ui-ux.md#the-mutation-choice): the pool stops and dims, three cards rise,
// a card is taken by touch, mouse or keys, its part grows on the creature, and Node replays the choice.
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

/** With this seed the first offer opens with Absorption Pores (as in the effects spec). */
const SEED = 29;
/** What grows round the start: enough for the first evolution. */
const MEALS = [
  { x: 10, y: 2 },
  { x: 11, y: 4 },
  { x: 7, y: 8 },
  { x: 5, y: 13 },
];

test('an offer stops the pool, its card is taken, and the part grows on', async ({
  game,
  page,
  shot,
  hasTouch,
}) => {
  test.setTimeout(120_000);
  await game.play('first_pool', SEED);
  let state = await game.state();
  for (const meal of MEALS) {
    state = await game.swimTo(meal, { stopAtOffer: true });
    if (state.offer) break;
  }
  expect(state.offer, 'an offer opened on the way').not.toBeNull();
  const offer = state.offer ?? [];
  expect(offer.length).toBeGreaterThan(0);
  const cards = page.locator('[data-testid^="card-"] button');
  await expect(cards).toHaveCount(offer.length);
  // Every card and the Evolve button inside the window.
  const window = page.viewportSize() ?? { width: 0, height: 0 };
  for (const target of [...(await cards.all()), page.getByTestId('evolve')]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    if (!box) continue;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(window.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(window.height + 0.5);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByTestId('evolve')).toBeDisabled();
  await page.waitForTimeout(400);
  await shot('choice-offer');
  // The run waits for the choice.
  expect((await game.state()).step).toBe(state.step);

  const card = offer.length - 1;
  state = await game.choose(card, hasTouch ? 'tap' : 'click');
  expect(state.offer).toBeNull();
  expect(state.creature.mutations.map((m) => m.id)).toContain(offer[card]?.id);
  // The part grows in.
  await page.waitForTimeout(800);
  await shot('choice-grown');
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);

  const played = await game.log();
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});
