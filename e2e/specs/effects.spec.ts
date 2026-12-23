// The feedback effects (docs/game/compendium/effects.md): a run among the pool's organisms that meets each of
// them, filmed and replayed in Node, and more than ten at once within the draw-call budget.
import type { GameDriver, RunState } from '../fixtures/driver';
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

/** The mutations' (M2.B3), filmed in a run that grows them and, with reduced motion, round the field's swimmer. */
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
  test.setTimeout(240_000);
  await game.play('first_pool', SEED);
  // The cells heal between the predator's hunts and the membrane softens its bites: either may outlast the wait.
  game.prefer(['absorption_pores', 'propulsion_tail']);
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
        if (state?.offer) await game.choose(game.cardOf(state.offer));
        return state?.ended ?? null;
      },
      // The predator comes in its own time, slower on a busy machine.
      { timeout: 120_000 },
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

/**
 * With this seed and every mutation in the pool (`?unlock=all`, M2.D2) the offers bring these, in this order: the
 * tail bursts on a turn, the membrane pulses, the two together open Arc Wake (a charge left where a burst ends),
 * and the cells heal what a bite took.
 */
const GROWN_SEED = 51;
const GROWN = ['propulsion_tail', 'electric_membrane', 'regenerative_cells'];
/**
 * By the predator's den (the small hunters leave a creature this big alone) and back to its territory's edge: a turn
 * at each end bursts, and the predator that follows runs into the charge; a bite heals over on the way back.
 */
const NEAR_DEN = { x: 24, y: 5 };
/** In the gap between the rocks west of the den, where the grown creature (a radius of 0.95 u) still fits. */
const AWAY = { x: 18, y: 7 };
/** A few cells west of the den, still inside the predator's territory. */
const DODGE = { x: 21, y: 6 };
/** Legs between the two, then bites on purpose, before it gives up. */
const LEGS = 8;
const BITES = 3;

/**
 * Waits until `holds` for the run, an offer meanwhile taking the preferred card; null once the run ends or after
 * `ms` (a busy machine's time).
 */
async function until(
  game: GameDriver,
  holds: (state: RunState) => boolean,
  ms = 60_000,
): Promise<RunState | null> {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    const state = await game.state().catch(() => null);
    if (!state || state.ended !== null) return null;
    if (holds(state)) return state;
    if (state.offer) await game.choose(game.cardOf(state.offer));
    else await new Promise((done) => setTimeout(done, 200));
  }
  return null;
}

test("a run that grows the tail, the membrane and the cells shows the mutations' effects", async ({
  game,
  page,
  shot,
}) => {
  test.setTimeout(600_000);
  await game.play('first_pool', GROWN_SEED, 'unlock=all');
  game.prefer(GROWN);
  const cut = await filmEffects(page, MUTATIONS);
  const state = await game.feedUntil((s) => (s.events.mutated ?? 0) >= GROWN.length);
  expect(state.creature.mutations.map((m) => m.id)).toEqual(GROWN);
  const missing = async () => {
    const { shown } = await game.effects();
    return MUTATIONS.filter((id) => !shown[id]);
  };
  for (let leg = 0; leg < LEGS && (await missing()).length > 0; leg++) {
    const ended = await game.swimTo(leg % 2 === 0 ? NEAR_DEN : AWAY).then(
      () => false,
      (e: Error) => {
        if (!e.message.includes('the run ended')) throw e;
        return true;
      },
    );
    if (ended) break;
  }
  // The cells heal only what a bite took, 3 s after it, and a charge goes off only on what hunts the creature: so a
  // bite on purpose, resting by the den until the predator lands one, a dodge with the predator on its heels (the
  // turn that stops it there bursts), and away out of its territory until the cells close the wound.
  const full = (await game.state()).creature.health;
  const wanted = () => missing().then((ids) => ids.some((id) => id === 'fx_heal' || id === 'fx_discharge'));
  for (let bite = 0; bite < BITES && (await wanted()); bite++) {
    // Never into the den with less than two bites' worth.
    if (!(await until(game, (s) => s.creature.health >= full * 0.7))) break;
    const before = await game.swimTo(NEAR_DEN).catch(() => null);
    const bitten = before && (await until(game, (s) => s.creature.health < before.creature.health));
    if (!bitten) break;
    if (!(await game.swimTo(DODGE).catch(() => null))) break;
    if (!(await game.swimTo(AWAY).catch(() => null))) break;
    await until(game, (s) => (s.events.healed ?? 0) > (bitten.events.healed ?? 0));
  }
  expect(await missing()).toEqual([]);
  const strip = await cut();
  await shot('effects-mutations-run', strip);
  expect(strip.drawn).toBe(MUTATIONS.length);
});

test("the mutations' effects show round the field's swimmer (motion: reduce)", async ({
  game,
  page,
  shot,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ query: `field&fx=${MUTATIONS.join(',')}` });
  await game.renderer();
  const cut = await filmEffects(page, MUTATIONS);
  const strip = await cut();
  await shot('effects-mutations-reduce', strip);
  expect(strip.drawn).toBe(MUTATIONS.length);
});
