// The feedback effects (docs/game/compendium/effects.md): a run among the pool's organisms that meets each of
// them, filmed and replayed in Node, and more than ten at once within the draw-call budget.
import { filmEffects } from '../fixtures/film';
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

const FEEDBACK = [
  'fx_feed',
  'fx_absorb',
  'fx_grow',
  'fx_mutation',
  'fx_energy',
  'fx_hurt',
  'fx_warn',
  'fx_dissolve',
];

/** The mutations' (M2.B3): until `?unlock=all` (M2.D2) a run cannot grow all six, so the field films them. */
const MUTATIONS = [
  'fx_pulse_charge',
  'fx_pulse',
  'fx_heal',
  'fx_synergy',
  'fx_burst',
  'fx_charge',
  'fx_discharge',
];

/** With this seed the first offer opens with Absorption Pores. */
const SEED = 29;
/** What grows round the start: algae, two nutrients, and algae again to absorb with the pores. */
const MEALS = [
  { x: 10, y: 2 },
  { x: 11, y: 4 },
  { x: 7, y: 8 },
  { x: 5, y: 13 },
];
/** Where the predator lives. */
const DEN = { x: 8, y: 24 };

test('a run from the first bite to its end shows every feedback effect', async ({ game, page, shot }) => {
  test.setTimeout(150_000);
  await game.play('first_pool', SEED);
  const cut = await filmEffects(page, FEEDBACK);
  for (const meal of MEALS) await game.swimTo(meal);
  await expect
    .poll(async () => Object.keys((await game.effects()).shown), { timeout: 30_000 })
    .toEqual(expect.arrayContaining(['fx_feed', 'fx_absorb', 'fx_grow', 'fx_mutation', 'fx_energy']));
  // It may not get there: what hunts on the way ends the run as well.
  await game.swimTo(DEN).catch((e: Error) => {
    if (!e.message.includes('the run ended')) throw e;
  });
  // Waiting for the predator, it may evolve again: an offer waits for its card. The death's result (1.6 s)
  // takes the run away, under load before a look at it: so the wait ends at the result, and the run is read
  // as it was left.
  await expect
    .poll(
      async () => {
        if ((await game.screen()) === 'result') return 'result';
        const state = await game.state().catch(() => null);
        if (state?.offer) await game.choose(0);
        return state?.ended ?? null;
      },
      { timeout: 60_000 },
    )
    .toBe('result');
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'died');

  const { shown } = await game.effects();
  for (const id of FEEDBACK) expect(shown[id], id).toBeGreaterThan(0);
  const strip = await cut();
  await shot('effects-run', strip);
  expect(strip.drawn).toBe(FEEDBACK.length);
  const played = await game.left();
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});

for (const motion of ['no-preference', 'reduce'] as const)
  test(`more than ten at once stay within the draw calls (motion: ${motion})`, async ({
    game,
    page,
    shot,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await game.open({ query: 'field' });
    const { calls: without } = await game.renderer();
    await game.open({ query: 'field&fx' });
    await game.renderer();
    await expect.poll(async () => (await game.effects()).most, { timeout: 30_000 }).toBeGreaterThan(10);
    const cut = await filmEffects(page, ['fx_feed']);
    const strip = await cut();
    await shot(`effects-ten-${motion}`, strip);
    expect(strip.drawn).toBe(1);
    await shot(`effects-field-${motion}`);
    const { calls, budget } = await game.renderer();
    expect(calls).toBeLessThanOrEqual(budget);
    // One batch, however many play.
    expect(calls - without).toBeLessThanOrEqual(1);
  });

for (const motion of ['no-preference', 'reduce'] as const)
  test(`the mutations' effects show round the field's swimmer (motion: ${motion})`, async ({
    game,
    page,
    shot,
  }) => {
    await page.emulateMedia({ reducedMotion: motion });
    await game.open({ query: `field&fx=${MUTATIONS.join(',')}` });
    await game.renderer();
    const cut = await filmEffects(page, MUTATIONS);
    const strip = await cut();
    await shot(`effects-mutations-${motion}`, strip);
    expect(strip.drawn).toBe(MUTATIONS.length);
  });
