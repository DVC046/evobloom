import { type Effect, Mutation, type Organism } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { setSizeClass } from '../creature/creature';
import { hurt, PLAYER, stun } from '../damage';
import type { SimEvent } from '../events';
import { mutate } from '../evolve/evolve';
import { CONTENT } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import type { Dweller } from '../organisms/organism';
import { NOBODY } from '../organisms/organism';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { conceal, STILL } from './camouflage';

type EffectIn = { kind: Effect['kind'] } & Record<string, unknown>;
const grow = (world: World, effect: EffectIn) =>
  mutate(world, {
    mutation: Mutation.parse({
      ...{
        id: 'skin',
        name: 'test.skin.name',
        hint: 'test.skin.hint',
        clue: 'test.skin.clue',
        blurb: 'test.skin.blurb',
      },
      ...{ family: 'defense', rarity: 'common', part: { asset: 'skin', socket: 'skin' }, tags: ['test'] },
      ...{ nameRoot: 'test', unlock: 'start', ranks: [[effect]] },
    }),
    rank: 1,
  });

const [MOTE, STALKER] = CONTENT.organisms as [Organism, Organism];

/** 30 × 30 of open water, the creature at (15, 15); `#` cells are rock; one mote and one stalker far off. */
function pool(rock: readonly [number, number][] = []): World {
  const size = 30;
  const cells = Array.from({ length: size * size }, (_, i) =>
    rock.some(([x, y]) => y * size + x === i) ? 1 : 0,
  );
  const map: WorldMap = {
    ...{ width: size, height: size, start: { x: 15, y: 15 }, goal: { x: 15, y: 15 }, cols: 2 },
    ...{ cells, spots: [], modules: Array(4).fill(null) },
    homes: [
      { kind: 'organism', x: 26, y: 3 },
      { kind: 'hunter', x: 3, y: 3 },
    ],
  };
  const populations = [MOTE, STALKER].map((o) => ({ organism: o.id, min: 1, max: 1 }));
  return createWorld({
    ...{ map, seed: 1 },
    content: { ...CONTENT, organisms: [MOTE, STALKER], biome: { ...CONTENT.biome, populations } },
  });
}
const byId = (world: World, id: string) => world.organisms.find((o) => o.id === id) as Dweller;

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

describe('regen', () => {
  const REGEN = { kind: 'regen', amount: 4, every: 30, after: 120 } as const;
  /** The creature at 60 of 100 health, hit at step 100. */
  function hit(): World {
    const w = pool();
    grow(w, REGEN);
    w.step = 100;
    hurt(w, w.creature, { damage: 40, by: 0, id: 'x', x: 0, y: 0, warned: 0 });
    return w;
  }

  it('first after its steps unharmed, then every few steps, by its amount', () => {
    const w = hit();
    const events = run(w, 200);
    expect(stepsOf(events, 'healed')).toEqual([220, 250, 280]);
    expect(events.find((e) => e.type === 'healed')).toMatchObject({ amount: 4, left: 64 });
    expect(w.creature.health).toBe(72);
  });

  it('a new hit starts the count again; it never heals past the most', () => {
    const w = hit();
    run(w, 119);
    hurt(w, w.creature, { damage: 10, by: 0, id: 'x', x: 0, y: 0, warned: 0 });
    expect(stepsOf(run(w, 121), 'healed')).toEqual([339]);

    const full = hit();
    full.creature.health = 98;
    const events = run(full, 200);
    expect(events.filter((e) => e.type === 'healed')).toMatchObject([{ amount: 2, left: 100 }]);
  });

  it('nothing without it, nothing for the dead', () => {
    const w = pool();
    w.step = 100;
    hurt(w, w.creature, { damage: 40, by: 0, id: 'x', x: 0, y: 0, warned: 0 });
    expect(stepsOf(run(w, 200), 'healed')).toEqual([]);
  });
});

describe('pulse', () => {
  const PULSE = { kind: 'pulse', radius: 2.2, damage: 12, stun: 45, every: 60, charge: 20 } as const;
  /**
   * Grown at step 0, the pulse goes off at step 60. The mote and the stalker, held still, `gap` u from the reach of
   * the pulse (its radius round the creature's edge), on either side.
   */
  function primed(gap: number, sizeClass = 1, rock: readonly [number, number][] = []) {
    const w = pool(rock);
    grow(w, PULSE);
    const events = run(w, 60);
    setSizeClass(w.creature, w.body, sizeClass);
    const { x, y, radius } = w.creature;
    const mote = byId(w, 'mote');
    const stalker = byId(w, 'stalker');
    mote.x = x - (radius + 2.2 + mote.radius + gap);
    mote.y = y;
    stalker.x = x + radius + 2.2 + stalker.radius + gap;
    stalker.y = y;
    for (const o of [mote, stalker]) stun(w, o, 1);
    return { w, mote, stalker, events: [...events, ...run(w, 1)] };
  }

  it('charges for its steps, goes off on its rhythm, and comes again', () => {
    const { w, events } = primed(-0.05);
    expect(stepsOf(events, 'pulse_charging')).toEqual([40]);
    expect(events.find((e) => e.type === 'pulse_charging')).toMatchObject({
      id: 'skin',
      steps: 20,
      radius: 2.7,
    });
    expect(stepsOf(events, 'pulse_fired')).toEqual([60]);
    expect(events.find((e) => e.type === 'pulse_fired')).toMatchObject({ touched: 2 });
    const later = run(w, 60);
    expect(stepsOf(later, 'pulse_charging')).toEqual([100]);
    expect(stepsOf(later, 'pulse_fired')).toEqual([120]);
  });

  it('stuns all within its reach and hurts the smaller, by its id', () => {
    const { mote, stalker, events } = primed(-0.05);
    expect(stalker).toMatchObject({ health: 30, stunnedUntil: 60 + 45 });
    expect(mote.health).toBe(0);
    expect(events.filter((e) => e.type === 'damaged')).toMatchObject([{ by: PLAYER, id: 'skin' }]);

    const large = primed(-0.05, 3);
    expect(large.stalker.health).toBe(30 - 12);
    expect(large.stalker.stunnedUntil).toBe(105);
  });

  it('leaves what is beyond its reach or behind rock', () => {
    const { mote, stalker, events } = primed(0.05);
    expect(events.find((e) => e.type === 'pulse_fired')).toMatchObject({ touched: 0 });
    expect([mote.health, stalker.stunnedUntil]).toEqual([1, 61]);

    // A wall at x 17 hides the stalker, at 15.5 + 0.5 + 2.2 + 0.6 − 0.05.
    const behind = primed(
      -0.05,
      1,
      [14, 15, 16].map((y) => [17, y]),
    );
    expect(behind.events.find((e) => e.type === 'pulse_fired')).toMatchObject({ touched: 1 });
    expect(behind.stalker.stunnedUntil).toBe(61);
  });
});

describe('camouflage', () => {
  const SKIN = { kind: 'camouflage', detection: 0.6, still: 0.35, revealOnFeed: 60 } as const;
  const EAST = { x: 127, y: 0, buttons: 0 };

  it('noticed nearer while it swims, nearer still while it keeps still', () => {
    const w = pool();
    expect(w.creature.detection).toBe(6);
    grow(w, SKIN);
    expect(w.creature.detection).toBeCloseTo(3.6);
    run(w, 1);
    expect(w.creature.detection).toBeCloseTo(2.1);
    run(w, 20, EAST);
    expect(w.creature.detection).toBeCloseTo(3.6);
    // Slowing down, it is still once under its share of the top speed.
    const c = w.creature;
    let steps = 0;
    while (w.creature.detection > 3) {
      run(w, 1);
      steps += 1;
    }
    expect(Math.hypot(c.vx, c.vy)).toBeLessThan(c.speed * STILL);
    expect(steps).toBeGreaterThan(1);
  });

  it('a meal shows it in full for its steps', () => {
    const w = pool();
    grow(w, SKIN);
    w.step = 500;
    w.events.push({
      type: 'fed',
      step: 500,
      x: 0,
      y: 0,
      food: 0,
      id: 'x',
      tag: 'nutrient',
      biomass: 1,
      left: 0,
    });
    conceal(w);
    expect(w.creature.detection).toBe(6);
    const seen: number[] = [];
    for (let i = 0; i < 70; i++) {
      step(w, NEUTRAL_FRAME);
      if (w.creature.detection === 6) seen.push(w.step - 1);
    }
    expect([seen[0], seen.at(-1), seen.length]).toEqual([500, 559, 60]);
    expect(w.creature.detection).toBeCloseTo(2.1);
  });

  it('a hunter loses a still, camouflaged creature beyond its share of the distance', () => {
    const at = (w: World, distance: number) => {
      const stalker = byId(w, 'stalker');
      stalker.x = w.creature.x - distance;
      stalker.y = w.creature.y;
      run(w, 1);
      return stalker.prey;
    };
    const plain = pool();
    run(plain, 1);
    expect(at(plain, 5.9)).toBe(PLAYER);

    const w = pool();
    grow(w, SKIN);
    run(w, 1);
    expect(at(w, 2.15)).toBe(NOBODY);
    expect(at(w, 2.05)).toBe(PLAYER);
    expect(at(w, 2.15)).toBe(NOBODY);
  });
});
