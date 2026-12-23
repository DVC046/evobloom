// Synergies on the real data (docs/game/04-mutations.md#synergies), each found by what it adds, never by its id.
import { MUTATIONS, SYNERGIES } from '@eb/game-data';
import type { Effect, Mutation, Organism, Synergy } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { hurt, PLAYER } from './damage';
import { playEffects } from './effects/effects';
import type { SimEvent } from './events';
import { mutate } from './evolve/evolve';
import { CONTENT } from './golden/fixture';
import { hashWorld } from './hash';
import { type InputFrame, NEUTRAL_FRAME } from './input';
import { type Dweller, NOBODY } from './organisms/organism';
import { step } from './step';
import { completesSynergy, meets } from './synergy';
import { createWorld, type World, type WorldMap } from './world';

const STALKER = CONTENT.organisms[1] as Organism;
const SIZE = 30;

/** Open water, the creature at (15, 15) and one stalker far off, with the real mutations and synergies. */
function pool(synergies: readonly Synergy[] = SYNERGIES): World {
  const map: WorldMap = {
    ...{ width: SIZE, height: SIZE, start: { x: 15, y: 15 }, goal: { x: 15, y: 15 }, cols: 2 },
    ...{ cells: Array(SIZE * SIZE).fill(0), spots: [], modules: Array(4).fill(null) },
    homes: [{ kind: 'hunter', x: 3, y: 3 }],
  };
  const biome = { ...CONTENT.biome, populations: [{ organism: STALKER.id, min: 1, max: 1 }] };
  const content = { ...CONTENT, mutations: MUTATIONS, synergies, organisms: [STALKER], biome };
  return createWorld({ map, seed: 1, content });
}

const adding = (kind: Effect['kind']): Synergy => {
  const found = SYNERGIES.find((s) => s.adds.some((e) => e.kind === kind));
  if (!found) throw new Error(`no synergy adds ${kind}`);
  return found;
};
/** The mutations a synergy names. */
const needed = (s: Synergy): Mutation[] => s.needs.map((n) => MUTATIONS.find((m) => m.id === n) as Mutation);

/** A pool whose creature has what the synergy needs; `on: false` leaves the synergy out of the content. */
function having(kind: Effect['kind'], on = true): World {
  const synergy = adding(kind);
  const w = pool(on ? [synergy] : []);
  for (const mutation of needed(synergy)) mutate(w, { mutation, rank: 1 });
  expect(w.creature.synergies).toEqual(on ? [synergy] : []);
  w.events.length = 0;
  return w;
}

function run(world: World, steps: number, frame: InputFrame = NEUTRAL_FRAME): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, frame);
    out.push(...world.events);
  }
  return out;
}
const stepsOf = (events: readonly SimEvent[], type: SimEvent['type']) =>
  events.filter((e) => e.type === type).map((e) => e.step);
const meal = (w: World, tag: 'crystal' | 'nutrient', left = 0) =>
  ({ type: 'fed', step: w.step, x: 0, y: 0, food: 0, id: 'x', tag, biomass: 1, left }) as const;

describe('turning on', () => {
  it('with its last need, once, after the mutation; a higher rank does not turn it on again', () => {
    for (const synergy of SYNERGIES) {
      const w = pool([synergy]);
      const [first, last] = needed(synergy) as [Mutation, Mutation];
      expect(completesSynergy(w, first)).toBe(false);
      mutate(w, { mutation: first, rank: 1 });
      expect(w.events.map((e) => e.type)).toEqual(['mutated']);
      expect(completesSynergy(w, first)).toBe(false);
      expect(completesSynergy(w, last)).toBe(true);
      mutate(w, { mutation: last, rank: 1 });
      expect(w.events.slice(1)).toMatchObject([{ type: 'mutated' }, { type: 'synergy_on', id: synergy.id }]);
      expect(completesSynergy(w, last)).toBe(false);
      mutate(w, { mutation: last, rank: 2 });
      expect(stepsOf(w.events, 'synergy_on')).toHaveLength(1);
      expect(w.creature.synergies).toEqual([synergy]);
    }
  });

  it('needs by tag are met by any with the tag, each need by another mutation', () => {
    const [a, b] = MUTATIONS as [Mutation, Mutation];
    const one = { ...a, tags: ['x', 'y'] };
    const other = { ...b, tags: ['x'] };
    expect(meets(['x', 'y'], [one])).toBe(false);
    // The first that fits "x" is the only one for "y".
    expect(meets(['x', 'y'], [one, other])).toBe(true);
    expect(meets(['x', b.id], [one, other])).toBe(true);
  });

  it('the data has the four of the MVP, one hidden', () => {
    expect(SYNERGIES).toHaveLength(4);
    expect(SYNERGIES.filter((s) => s.hidden)).toEqual([adding('pulse_on_food')]);
  });
});

describe('what each adds', () => {
  it('regen_sooner: healing starts twice as soon after a hit', () => {
    const wait = (w: World) => {
      hurt(w, w.creature, { damage: 40, by: 0, id: 'x', x: 0, y: 0, warned: -60 });
      return stepsOf(run(w, 200), 'healed')[0] as number;
    };
    const plain = wait(having('regen_sooner', false));
    expect(plain).toBeGreaterThan(0);
    expect(wait(having('regen_sooner'))).toBe(plain / 2);
  });

  it('feed_unseen: a meal does not reveal the creature', () => {
    const seen = (w: World) => {
      const c = w.creature;
      run(w, 1);
      const hidden = c.detection;
      // A step would empty the events: the effects' line alone, after a meal.
      w.events.push(meal(w, 'nutrient'));
      playEffects(w);
      return c.detection > hidden;
    };
    expect(seen(having('feed_unseen', false))).toBe(true);
    expect(seen(having('feed_unseen'))).toBe(false);
  });

  it('pulse_on_food: a crystal eaten whole starts the charge at once, other food does not', () => {
    const eat = (w: World, tag: 'crystal' | 'nutrient', left = 0) => {
      run(w, 10);
      w.events.length = 0;
      w.events.push(meal(w, tag, left));
      playEffects(w);
      const charging = stepsOf(w.events, 'pulse_charging');
      w.step += 1;
      return { charging, fired: stepsOf(run(w, 100), 'pulse_fired') };
    };
    const charge = having('pulse_on_food').creature.pulse?.charge as number;
    expect(eat(having('pulse_on_food'), 'crystal')).toEqual({ charging: [10], fired: [10 + charge] });
    const none = { charging: [], fired: [] };
    expect(eat(having('pulse_on_food'), 'nutrient')).toEqual(none);
    expect(eat(having('pulse_on_food'), 'crystal', 1)).toEqual(none);
    expect(eat(having('pulse_on_food', false), 'crystal')).toEqual(none);
  });
});

describe('burst_charge', () => {
  const EAST = { ...NEUTRAL_FRAME, x: 127 };
  const WEST = { ...NEUTRAL_FRAME, x: -127 };
  const { radius, damage, steps } = adding('burst_charge').adds.find(
    (e) => e.kind === 'burst_charge',
  ) as Extract<Effect, { kind: 'burst_charge' }>;

  /** East, then a turn back: a burst. The stalker is out of the way, hunting nobody. */
  function burst(on = true) {
    const w = having('burst_charge', on);
    run(w, 20, EAST);
    const from = { x: w.creature.x, y: w.creature.y };
    const events = run(w, 1, WEST);
    expect(w.creature.burstUntil).toBeGreaterThan(w.step);
    return { w, from, events, stalker: w.organisms[0] as Dweller };
  }
  /** Puts the stalker with its edge `gap` u from the charge's, on the far side from the creature. */
  function place(w: World, o: Dweller, prey: number, gap: number): void {
    const [charge] = w.creature.charges;
    if (!charge) throw new Error('no charge');
    o.x = charge.x + radius + o.radius + gap;
    o.y = charge.y;
    o.prey = prey;
  }

  it('left where the burst starts, gone after its steps', () => {
    const { w, from, events } = burst();
    expect(events.find((e) => e.type === 'charge_left')).toMatchObject({ ...from, radius, steps });
    const { until } = w.creature.charges[0] as { until: number };
    expect(until).toBe(20 + steps);
    run(w, until - w.step);
    expect(w.creature.charges).toHaveLength(1);
    run(w, 1);
    expect(w.creature.charges).toEqual([]);
    expect(burst(false).w.creature.charges).toEqual([]);
  });

  it('hurts the first that follows, once; not what is beyond it, nor what does not hunt the creature', () => {
    for (const [prey, gap] of [
      [NOBODY, -0.1],
      [PLAYER, 0.01],
    ] as const) {
      const { w, stalker } = burst();
      place(w, stalker, prey, gap);
      playEffects(w);
      expect(stalker.health).toBe(STALKER.health);
      expect(w.creature.charges).toHaveLength(1);
    }
    const { w, stalker } = burst();
    place(w, stalker, PLAYER, -0.01);
    w.events.length = 0;
    playEffects(w);
    playEffects(w);
    expect(stalker.health).toBe(STALKER.health - damage);
    expect(w.creature.charges).toEqual([]);
    expect(w.events).toMatchObject([
      { type: 'charge_fired', who: stalker.who },
      { type: 'damaged', who: stalker.who, by: PLAYER, id: adding('burst_charge').id, amount: damage },
    ]);
  });

  it('counts in the hash', () => {
    const { w } = burst();
    const before = hashWorld(w);
    w.creature.charges = [];
    expect(hashWorld(w)).not.toBe(before);
  });
});
