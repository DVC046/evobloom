// The mutation choice (docs/game/13-ui-ux.md#the-mutation-choice): the pool stops and dims, three cards rise,
// a card is taken by touch, mouse or keys, its part grows on the creature, and Node replays the choice.
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

/** With this seed the first offer opens with Absorption Pores (as in the effects spec). */
const SEED = 29;
/** What grows round the start: enough for the first evolution. */
/** Each project takes another card: together they grow every part of the offer. */
const CARD: Readonly<Record<string, number>> = {
  phone: 2,
  small: 0,
  sideways: 1,
  tablet: 0,
  desktop: 1,
  webgl2: 2,
};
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
}, testInfo) => {
  await game.play('first_pool', SEED);
  let state = await game.state();
  for (const meal of MEALS) {
    state = await game.swimTo(meal, { stopAtOffer: true });
    if (state.offer) break;
  }
  // The pool's food divides and blooms (M3.A1, A3): where the meals had gone, the nearest food brings the offer.
  if (!state.offer) state = await game.feedUntil(() => false, { stopAtOffer: true });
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
  // A fresh profile has not researched Second Look.
  await expect(page.getByTestId('reroll')).toHaveCount(0);
  // The kit's stills give way to portraits of this creature, drawn beside the running pool (a still is a file here).
  for (const card of await cards.all())
    await expect(card.locator('.eb-card-slide img')).toHaveAttribute('src', /^data:/, { timeout: 20_000 });
  await page.waitForTimeout(400);
  await shot('choice-offer');
  // The run waits for the choice.
  expect((await game.state()).step).toBe(state.step);

  const card = Math.min(offer.length - 1, CARD[testInfo.project.name] ?? 0);
  state = await game.choose(card, hasTouch ? 'tap' : 'click');
  expect(state.offer).toBeNull();
  expect(state.creature.mutations.map((m) => m.id)).toContain(offer[card]?.id);
  // The part grows in, merged: a draw call a material, and a shadow only where it wears the skin; within its budget.
  await expect.poll(async () => (await game.creature()).parts.length).toBe(1);
  const creature = await game.creature();
  testInfo.annotations.push({ type: 'creature draw calls', description: JSON.stringify(creature) });
  expect(creature.parts[0]?.placeholder).toBe(false);
  expect(creature.parts[0]?.calls).toBeLessThanOrEqual(creature.partBudget);
  await page.waitForTimeout(800);
  await shot('choice-grown');
  const { calls, budget } = await game.renderer();
  expect(calls).toBeLessThanOrEqual(budget);

  const played = await game.log();
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});

test('the cards fit in the pseudo-locale, and tell what they change', async ({ game, page, shot }) => {
  await game.play('first_pool', SEED, 'lang=qps&unlock=all');
  let state = await game.state();
  for (const meal of MEALS) {
    state = await game.swimTo(meal, { stopAtOffer: true });
    if (state.offer) break;
  }
  expect(state.offer, 'an offer opened on the way').not.toBeNull();
  const cards = page.locator('[data-testid^="card-"] button');
  const window = page.viewportSize() ?? { width: 0, height: 0 };
  for (const target of [...(await cards.all()), page.getByTestId('evolve'), page.getByTestId('reroll')]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    if (!box) continue;
    expect(box.y + box.height).toBeLessThanOrEqual(window.height + 0.5);
    expect(box.x + box.width).toBeLessThanOrEqual(window.width + 0.5);
  }
  // Every card says what it changes, in one line.
  for (const card of await cards.all()) {
    const change = card.locator('.eb-card-change');
    await expect(change).toHaveCount(1);
    const { height, line } = await change.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      line: Number.parseFloat(getComputedStyle(el).lineHeight),
    }));
    expect(height).toBeLessThanOrEqual(line * 1.5);
  }
  await page.waitForTimeout(400);
  await shot('choice-offer-qps');
});

test('Second Look draws the offer once more, and Node replays it', async ({ game, page, shot, hasTouch }) => {
  await game.play('first_pool', SEED, 'unlock=all');
  const before = await game.feedUntil(() => false, { stopAtOffer: true });
  const shown = (before.offer ?? []).map((c) => c.id);
  expect(shown.length).toBeGreaterThan(0);
  // The cards, Evolve and the reroll beside it are inside the window, the buttons a thumb high.
  const window = page.viewportSize() ?? { width: 0, height: 0 };
  const cards = page.locator('[data-testid^="card-"] button');
  await page.waitForTimeout(800);
  for (const target of [...(await cards.all()), page.getByTestId('evolve'), page.getByTestId('reroll')]) {
    const box = await target.boundingBox();
    expect(box).not.toBeNull();
    if (!box) continue;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(window.width + 0.5);
    expect(box.y + box.height).toBeLessThanOrEqual(window.height + 0.5);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
  await shot('choice-reroll');
  // A selected card is let go with its offer.
  await page.getByTestId('card-0').getByRole('button').click();
  await expect(page.getByTestId('evolve')).toBeEnabled();
  let state = await game.reroll(hasTouch ? 'tap' : 'keys');
  expect(state.step).toBe(before.step);
  expect((state.offer ?? []).some((c) => !shown.includes(c.id))).toBe(true);
  await expect(page.getByTestId('evolve')).toBeDisabled();
  // One a run.
  await expect(page.getByTestId('reroll')).toHaveCount(0);
  await page.waitForTimeout(800);
  await shot('choice-rerolled');

  const card = state.offer?.[1]?.id;
  state = await game.choose(1);
  expect(state.creature.mutations.map((m) => m.id)).toEqual([card]);
  const played = await game.log();
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});

/**
 * With this seed and every mutation in the pool (`?unlock=all`, as in the effects spec) the first offer has the
 * Propulsion Tail and the second the Electric Membrane, which opens Arc Wake with it.
 */
const SYNERGY_SEED = 51;

test('a card that opens a synergy says so, and once taken the HUD names it', async ({ game, page, shot }) => {
  await game.play('first_pool', SYNERGY_SEED, 'unlock=all');
  game.prefer(['propulsion_tail']);
  let state = await game.feedUntil((s) => (s.events.mutated ?? 0) >= 1);
  expect(state.creature.mutations.map((m) => m.id)).toEqual(['propulsion_tail']);
  state = await game.feedUntil(() => false, { stopAtOffer: true });
  const offer = state.offer ?? [];
  const card = offer.findIndex((c) => c.id === 'electric_membrane');
  expect(card, 'the second offer has the membrane').toBeGreaterThanOrEqual(0);
  const opens = page.getByTestId(`card-${card}`).locator('.eb-card-opens');
  await expect(opens).toBeVisible();
  await expect(opens).not.toBeEmpty();
  await page.waitForTimeout(400);
  await shot('choice-synergy-offer');

  // The line stands for 3 s of the clock: the page notes it as it comes, for a look that is late under load.
  await page.evaluate(() => {
    const view = window as unknown as { __synergy?: string };
    const note = new MutationObserver(() => {
      const line = document.querySelector('[data-testid="hud-synergy"]');
      const box = line?.getBoundingClientRect();
      if (!line?.textContent || !box?.width || !box.height) return;
      view.__synergy = line.textContent;
      note.disconnect();
    });
    note.observe(document.body, { subtree: true, childList: true, characterData: true });
  });
  state = await game.choose(card);
  expect(state.creature.mutations.map((m) => m.id)).toContain('electric_membrane');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __synergy?: string }).__synergy ?? ''))
    .not.toBe('');
  await shot('choice-synergy-hud');
});
