// The feedback effects (docs/game/compendium/effects.md): a run among the pool's organisms that meets each of
// them, filmed and replayed in Node, and more than ten at once within the draw-call budget.
import type { RunState } from '../fixtures/driver';
import { filmEffects } from '../fixtures/film';
import { replay } from '../fixtures/replay';
import { bringPredator, callEvent, calm, goToEvent, setPatterns, threeDangers } from '../fixtures/stage';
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
 * Two runs on the first pool (seeds by run, from this one): the first grows, takes Absorption Pores (an early offer
 * has them) and feeds with them; restarted, the second swims straight to the predator's den and dies there.
 * One run cannot do both since nutrient cells divide (M3.A1): with the pores it grows past the predator's size
 * on its way down (the algae round the den) and is no longer hunted.
 */
const SEED = 13;
/** Where the predator lives; with the next seed it takes a small creature that swims there soonest, about 1,500 steps in all. */
const DEN = { x: 8, y: 24 };

test('a run from the first bite to its end shows every feedback effect', async ({ game, page, shot }) => {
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
/** Two places in open water: on the way to and fro a sharp turn bursts and leaves a charge. */
const TO = { x: 21, y: 4 };
const FRO = { x: 24, y: 5 };
/** Turns it takes for a charge, and bites it takes or charges it leaves, before it gives up. */
const TURNS = 8;
const ROUNDS = 5;

test("a run that grows the tail, the membrane and the cells shows the mutations' effects", async ({
  game,
  page,
  shot,
}) => {
  await game.play('first_pool', GROWN_SEED, `unlock=all&adapt=${ADAPTATION}`);
  game.prefer(OFFERED);
  const cut = await filmEffects(page, MUTATIONS);
  const grown = await game.feedUntil((s) => (s.events.mutated ?? 0) >= OFFERED.length);
  expect(grown.creature.mutations.map((m) => m.id)).toEqual(GROWN);
  const count = (s: RunState, type: string) => s.events[type] ?? 0;
  /** Whether one more `type` comes within so many steps. */
  const comes = async (type: string, most: number) => {
    const next = { count: count(await game.state(), type) + 1, most };
    return game.waitFor(type, next).then(
      () => true,
      (e: Error) => {
        if (!e.message.startsWith('waitFor: no ')) throw e;
        return false;
      },
    );
  };
  // The cells heal only what a bite took. By play a second bite took minutes or never came: the predator rests, gives
  // up, or finds the creature grown past its prey. So it is brought, bites by its own rules, and leaves it to heal.
  // The membrane's pulse stuns it, and `damaged` counts what the pulse hurts too: the creature's own health tells.
  for (let i = 0, healed = false; i < ROUNDS && !healed; i++) {
    await bringPredator(page);
    const { health } = (await game.state()).creature;
    const bitten = async () => (await game.state()).creature.health < health;
    for (let hit = 0; hit < ROUNDS && !(await bitten()); hit++) await comes('damaged', 300);
    await calm(page);
    healed = (await bitten()) && (await comes('healed', 600));
  }
  // A charge goes off only on what hunts the creature, and lasts two seconds: the predator is brought as it is left.
  for (let i = 0; i < ROUNDS && count(await game.state(), 'charge_fired') === 0; i++) {
    const before = count(await game.state(), 'charge_left');
    const left = (s: RunState) => count(s, 'charge_left') > before;
    for (let turn = 0; turn < TURNS && !left(await game.state()); turn++)
      await game.swimTo(turn % 2 ? FRO : TO, { until: left });
    await bringPredator(page);
    await comes('charge_fired', 60);
    await calm(page);
  }
  // The membrane pulses on its own rhythm, which may not have come round yet.
  await game.waitFor('pulse_fired');
  const { shown } = await game.effects();
  expect(MUTATIONS.filter((id) => !shown[id])).toEqual([]);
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

for (const kind of ['bloom', 'surge', 'migration'] as const)
  test(`an event tints the water as it warns and as it begins (${kind})`, async ({ game, page, shot }) => {
    await game.play('first_pool');
    // Held at each picture: taken late under load, it would show the next phase.
    await game.hold();
    await callEvent(page, kind);
    await game.runOn(5);
    await game.waitFor('event_warned');
    await expect
      .poll(async () => Object.keys((await game.effects()).shown), { timeout: 30_000 })
      .toContain('fx_event');
    // The tint lies round the event's place, and fades in over the warning (180 steps or more).
    await goToEvent(page);
    await game.runOn(100);
    await shot(`event-${kind}-warned`);
    await game.unpace();
    await game.waitFor('event_started');
    await game.runOn(20);
    await shot(`event-${kind}-started`);
    await game.unpace();
    // With the ambience on: within the draw budget, and the frame time for the record (client.md#what-a-frame-costs).
    const r = await game.renderer();
    expect(r.calls).toBeLessThanOrEqual(r.budget);
    test.info().annotations.push({ type: 'frame-ms', description: r.frameMs.toFixed(1) });
  });

test('three dangers at once are told apart, with the patterns and without colour', async ({
  game,
  page,
  shot,
}) => {
  await game.play('first_pool');
  await game.hold();
  await callEvent(page, 'migration');
  await game.runOn(110);
  await threeDangers(page);
  await game.runOn(24);
  /** The same moment four ways: as it is and with the patterns, each in colour and in grey. */
  const fourWays = async (name: string) => {
    for (const patterns of [false, true]) {
      await setPatterns(page, patterns);
      for (const grey of [false, true]) {
        await page.evaluate((grey) => {
          document.documentElement.style.filter = grey ? 'grayscale(1)' : '';
          // The run is held, but it is still drawn: two frames on, the picture is this one.
          return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        }, grey);
        await shot(`dangers-${name}${patterns ? '-patterns' : ''}${grey ? '-grey' : ''}`);
      }
    }
    await page.evaluate(() => {
      document.documentElement.style.filter = '';
    });
  };
  const { shown } = await game.effects();
  expect(shown.fx_warn).toBeGreaterThanOrEqual(2);
  expect(shown.fx_event).toBeGreaterThan(0);
  await fourWays('warned');
  // The swelling has burst into its cloud.
  await game.runOn(50);
  expect((await game.effects()).shown.fx_spore_cloud).toBeGreaterThan(0);
  await fourWays('cloud');
  const r = await game.renderer();
  expect(r.calls).toBeLessThanOrEqual(r.budget);
});
