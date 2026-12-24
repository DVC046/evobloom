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

/**
 * Two runs on the first pool (seeds by run, from this one): the first grows, takes Absorption Pores (its first offer
 * opens with them) and feeds with them; restarted, the second swims straight to the predator's den and dies there.
 * One run cannot do both since nutrient cells divide (M3.A1): with the pores it grows past the predator's size
 * on its way down (the algae round the den) and is no longer hunted.
 */
const SEED = 28;
/** Where the predator lives; with the next seed it is home at the start and bites a small creature within 30 s. */
const DEN = { x: 8, y: 24 };

test('a run from the first bite to its end shows every feedback effect', async ({ game, page, shot }) => {
  test.setTimeout(480_000);
  await game.play('first_pool', SEED);
  game.prefer(['absorption_pores']);
  const cut = await filmEffects(page, FEEDBACK);
  const pores = await game.feedUntil((s) => s.creature.mutations.some((m) => m.id === 'absorption_pores'));
  await game.feedUntil((s) => s.creature.sizeClass >= 2 && (s.events.fed ?? 0) > (pores.events.fed ?? 0));
  await expect
    .poll(async () => Object.keys((await game.effects()).shown), { timeout: 30_000 })
    .toEqual(expect.arrayContaining(['fx_feed', 'fx_absorb', 'fx_grow', 'fx_mutation', 'fx_energy']));

  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  await expect
    .poll(async () => (await game.state().catch(() => null))?.seed, { timeout: 30_000 })
    .toBe(SEED + 1);
  // The cells heal between the predator's hunts, the membrane softens its bites and the pores grow it: the tail does neither.
  game.prefer(['propulsion_tail']);
  // It may not get there: what hunts on the way ends the run as well.
  await game.swimTo(DEN).catch((e: Error) => {
    if (!e.message.includes('the run ended')) throw e;
  });
  // Waiting for the predator, it may evolve: an offer waits for its card. The death's result (1.6 s) takes the
  // run away, under load before a look at it: so the wait ends at the result, and the run is read as it was left.
  await expect
    .poll(
      async () => {
        if ((await game.screen()) === 'result') return 'result';
        const state = await game.state().catch(() => null);
        if (state?.offer) await game.choose(game.cardOf(state.offer));
        return state?.ended ?? null;
      },
      // The predator comes in its own time, slower on a busy machine and slower still on WebGL 2.
      { timeout: 240_000 },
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
 * The run begins small with the cells (`?adapt=`, M2.D5), which heal what a bite took: fed to three offers it grew to
 * the predator's class before the bite on purpose on some screens, and a creature as big is no prey to it. With this
 * seed and every mutation in the pool (`?unlock=all`, M2.D2) the first two offers bring the rest, in this order: the
 * tail bursts on a turn, the membrane pulses, and the two together open Arc Wake (a charge left where a burst starts).
 */
const GROWN_SEED = 51;
const ADAPTATION = 'regenerative_cells';
const OFFERED = ['propulsion_tail', 'electric_membrane'];
const GROWN = [ADAPTATION, ...OFFERED];
/**
 * Within sight of the predator's den (29.5, 3.5; the small hunters leave a creature this big alone), a dodge a few
 * cells west still inside its territory (10 u), and a rest west of the gap between the rocks, out of its reach.
 * (A dodge south-east, off the home at (20, 5), outgrew the predator on the phone and the tablet as well.)
 */
const NEAR_DEN = { x: 24, y: 5 };
const DODGE = { x: 21, y: 4 };
/** The predator's size class: a creature as big is no prey to it. */
const PREDATOR_CLASS = 4;
const AWAY = { x: 13, y: 7 };
/**
 * Where it rests after a hurt while it waits to be whole: a spore cloud (what it swam through, or a drifter on it)
 * or a migration keeps it from healing where it is (M2.D5), so it moves on, round the room west of the gap.
 */
const RESTS = [AWAY, { x: 11, y: 2 }, { x: 12, y: 12 }];
/** Rounds of a bite on purpose, and dodges in each, before it gives up. */
const ROUNDS = 6;
const DODGES = 8;
/** Runs played again after a death (a third bite on the way away, a migration): the effects shown so far stay counted. */
const AGAIN = 2;

/**
 * Waits until `holds` for the run, an offer meanwhile taking the preferred card; null once the run ends or after
 * `ms` (a busy machine's time).
 */
async function until(
  game: GameDriver,
  holds: (state: RunState) => boolean,
  ms = 90_000,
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
  await game.play('first_pool', GROWN_SEED, `unlock=all&adapt=${ADAPTATION}`);
  game.prefer(OFFERED);
  const cut = await filmEffects(page, MUTATIONS);
  const grow = () => game.feedUntil((s) => (s.events.mutated ?? 0) >= OFFERED.length);
  const state = await grow();
  expect(state.creature.mutations.map((m) => m.id)).toEqual(GROWN);
  const missing = async () => {
    const { shown } = await game.effects();
    return MUTATIONS.filter((id) => !shown[id]);
  };
  // The cells heal only what a bite took, 3 s after it, and a charge goes off only on what hunts the creature (a
  // predator at rest after its bite does not): so a bite on purpose, resting by the den until the predator lands one;
  // dodges to and fro while it hunts again (the turn at each end bursts and leaves a charge in its way), until a
  // charge goes off or a second bite lands; then away out of its territory until the cells close the wound. The
  // membrane pulses meanwhile. Each round starts whole, so two bites never end it; a third on the way away may, and
  // the next run (the next seed, the cells again from the start) goes on with what is still missing.
  let full = state.creature.health;
  let again = AGAIN;
  let seed = GROWN_SEED;
  const shown = async (id: string) => !(await missing()).includes(id);
  // Where each round stopped short, so that a miss says why.
  const why: string[] = [];
  const swim = (place: { x: number; y: number }) =>
    game.swimTo(place).catch((e: Error) => {
      why.push(e.message);
      return null;
    });
  // What a round without a bite saw: the creature's class and place, the predator's place and phase.
  const seen = async () => {
    const now = await game.state().catch(() => null);
    if (!now) return 'no run';
    const at = (o: { x: number; y: number }) => `(${o.x.toFixed(1)}, ${o.y.toFixed(1)})`;
    const p = now.organisms.find((o) => o.id === 'basic_predator' && o.health > 0);
    const c = now.creature;
    return `class ${c.sizeClass} at ${at(c)}; predator ${p ? `at ${at(p)}, ${p.phase}` : 'none'}`;
  };
  // Waits until `holds`, moving to the next rest whenever something hurts it meanwhile; null once the run ends.
  let rested = 0;
  const rest = async (holds: (state: RunState) => boolean, ms: number) => {
    for (const by = Date.now() + ms; Date.now() < by; ) {
      let top = 0;
      const got = await until(
        game,
        (s) => {
          const hurt = s.creature.health < top;
          top = Math.max(top, s.creature.health);
          return hurt || holds(s);
        },
        by - Date.now(),
      );
      if (!got || holds(got)) return got;
      rested = (rested + 1) % RESTS.length;
      await swim(RESTS[rested] ?? AWAY);
    }
    return null;
  };
  // The rounds stop in time for the strip and the shot, so that a miss fails with its reasons, not the timeout.
  const end = Date.now() + 480_000;
  for (let round = 0; round < ROUNDS && Date.now() < end && (await missing()).length > 0; round++) {
    const run = await game.state().catch(() => null);
    if (!run || run.ended !== null) {
      why.push(`round ${round}: the run ended (${run?.ended ?? 'its result shows'})`);
      if (again-- <= 0) break;
      await expect.poll(() => game.screen(), { timeout: 30_000 }).toBe('result');
      await page.getByTestId('play-again').click();
      await expect
        .poll(async () => (await game.state().catch(() => null))?.seed, { timeout: 30_000 })
        .toBe(++seed);
      full = (await grow()).creature.health;
    }
    if (!(await rest((s) => s.creature.health >= full, 180_000))) {
      why.push(`round ${round}: not whole (${await seen()})`);
      continue;
    }
    const whole = await game.state();
    if (whole.creature.sizeClass >= PREDATOR_CLASS) {
      why.push(`round ${round}: grown to class ${whole.creature.sizeClass}, no prey to the predator`);
      break;
    }
    const before = await swim(NEAR_DEN);
    if (!before) continue;
    // The predator roams its territory between hunts: away from the den, the next round finds it home again.
    const bitten = await until(game, (s) => s.creature.health < before.creature.health, 60_000);
    if (!bitten) {
      why.push(`round ${round}: no bite by the den (${await seen()})`);
      await swim(AWAY);
      continue;
    }
    for (let leg = 0; leg < DODGES && !(await shown('fx_discharge')); leg++) {
      const now = await swim(leg % 2 === 0 ? DODGE : NEAR_DEN);
      if (!now || now.creature.health < bitten.creature.health) break;
    }
    if (!(await swim(AWAY))) continue;
    await rest((s) => (s.events.healed ?? 0) > (bitten.events.healed ?? 0), 90_000);
  }
  expect(await missing(), why.join('; ')).toEqual([]);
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

test('an event tints the water as it warns and as it begins (screenshots of both)', async ({
  game,
  shot,
}) => {
  test.setTimeout(300_000);
  await game.play('first_pool', SEED + 1);
  await game.waitFor('event_warned');
  await expect
    .poll(async () => Object.keys((await game.effects()).shown), { timeout: 30_000 })
    .toContain('fx_event');
  await shot('event-warned');
  await game.waitFor('event_started');
  await shot('event-started');
  // With the ambience on: within the draw budget, and the frame time for the record (client.md#what-a-frame-costs).
  const r = await game.renderer();
  expect(r.calls).toBeLessThanOrEqual(r.budget);
  test.info().annotations.push({ type: 'frame-ms', description: r.frameMs.toFixed(1) });
});
