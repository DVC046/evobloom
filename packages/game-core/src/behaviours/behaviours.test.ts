import { describe, expect, it } from 'vitest';
import { setSizeClass } from '../creature/creature';
import type { SimEvent } from '../events';
import { CONTENT, MAPS } from '../golden/fixture';
import { NEUTRAL_FRAME } from '../input';
import { Crowd } from '../organisms/crowd';
import type { Dweller } from '../organisms/organism';
import { CELL, crowdIn, GRAZER, SWIMMER, settle } from '../organisms/random-pool';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';

const STALKER = CONTENT.organisms[1] as (typeof CONTENT.organisms)[number];

/** Open water of 30 × 30 u, the creature in a corner; `wall` is a column of rock. */
function water(wall?: number, seed = 1): World {
  const size = 30;
  const cells = Array.from({ length: size * size }, (_, i) => (i % size === wall ? 1 : 0));
  const map: WorldMap = {
    ...{ width: size, height: size, cells, start: { x: 1, y: 1 }, goal: { x: 1, y: 1 } },
    ...{ spots: [], homes: [], cols: 2, modules: Array(4).fill(null) },
  };
  return createWorld({ map, content: CONTENT, seed });
}

function run(world: World, steps: number): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, NEUTRAL_FRAME);
    out.push(...world.events);
  }
  return out;
}

const between = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

describe('flee', () => {
  it('swims away at top speed from a hunter that could eat it', () => {
    const world = water();
    const hunter = settle(world, STALKER, 12, 15);
    const prey = settle(world, SWIMMER, 15, 15);
    run(world, 30);
    expect(prey.x).toBeGreaterThan(15.5);
    expect(prey.wantX).toBeCloseTo(4.2);
    expect(between(hunter, prey)).toBeGreaterThan(3);
  });

  it('heeds neither what may not eat it, nor what rock hides', () => {
    const calm = water();
    settle(calm, GRAZER, 12, 15);
    const beside = settle(calm, SWIMMER, 15, 15);
    run(calm, 1);
    expect(Math.hypot(beside.wantX, beside.wantY)).toBeCloseTo(2.1);

    const hidden = water(14);
    settle(hidden, STALKER, 12.5, 15);
    const behind = settle(hidden, SWIMMER, 16, 15);
    run(hidden, 1);
    expect(Math.hypot(behind.wantX, behind.wantY)).toBeCloseTo(2.1);
  });

  it('flees the creature once that is larger and eats organisms, from as far as it is noticed', () => {
    const world = water();
    const { creature } = world;
    Object.assign(creature, { x: 12, y: 15, diet: ['organism'] });
    const prey = settle(world, SWIMMER, 15, 15);
    const pace = () => {
      run(world, 1);
      return Math.hypot(prey.wantX, prey.wantY);
    };
    expect(pace()).toBeCloseTo(2.1);
    setSizeClass(creature, world.body, 2);
    // It chooses every sixth step.
    run(world, 5);
    expect(pace()).toBeCloseTo(4.2);
  });

  it('turns along the rock instead of into it', () => {
    const world = water(17);
    settle(world, STALKER, 13.5, 15);
    const prey = settle(world, SWIMMER, 16, 15);
    run(world, 1);
    expect(Math.abs(prey.wantY)).toBeGreaterThan(2.9);
  });
});

describe('school', () => {
  it('keeps near its kind without sitting on one another', () => {
    for (let seed = 0; seed < 5; seed++) {
      const world = water(undefined, seed);
      const all: Dweller[] = [];
      for (let i = 0; i < 6; i++) all.push(settle(world, SWIMMER, 14 + (i % 3), 14 + Math.floor(i / 3)));
      let [near, apart, looks] = [0, 0, 0];
      for (let i = 0; i < 20; i++) {
        run(world, 60);
        for (const a of all) {
          const next = Math.min(...all.filter((b) => b !== a).map((b) => between(a, b)));
          looks++;
          if (next < 3) near++;
          if (next > 0.3) apart++;
        }
      }
      expect(near / looks).toBeGreaterThan(0.8);
      expect(apart / looks).toBeGreaterThan(0.8);
    }
  });

  it('wanders alone, and beside others than its kind', () => {
    const world = water();
    const alone = settle(world, SWIMMER, 15, 15);
    settle(world, CELL, 17, 15);
    run(world, 1);
    expect(alone.turnAt).toBe(60);
    expect(Math.hypot(alone.wantX, alone.wantY)).toBeCloseTo(2.1);
  });
});

describe('divide', () => {
  it('fills the pool to its cap and no further, each half in open water', () => {
    const world = water();
    settle(world, CELL, 15, 15);
    const events = run(world, 6_000);
    const living = world.organisms.filter((o) => o.health > 0);
    expect(living).toHaveLength(30);
    const born = events.filter((e) => e.type === 'divided');
    expect(born).toHaveLength(29);
    expect(born[0]).toMatchObject({ who: 1, from: 0, id: 'cell' });
    world.organisms.forEach((o, i) => {
      expect(o.who).toBe(i);
    });
  });

  it('goes on when some are gone; the dead keep their number', () => {
    const world = water();
    settle(world, CELL, 15, 15);
    run(world, 6_000);
    for (const o of world.organisms.slice(0, 10)) o.health = 0;
    run(world, 700);
    expect(world.organisms.filter((o) => o.health > 0)).toHaveLength(30);
    expect(world.organisms).toHaveLength(40);
  });
});

describe('organisms eat each other', () => {
  it('a grazer goes for a cell in sight and absorbs it, but not what is outside its diet', () => {
    const world = water();
    const grazer = settle(world, GRAZER, 10, 15);
    const cell = settle(world, { ...CELL, behaviours: [{ kind: 'drift', speed: 0.3 }] }, 15, 15);
    const swimmer = settle(world, { ...SWIMMER, behaviours: [{ kind: 'drift', speed: 0.3 }] }, 10, 15);
    const events = run(world, 400).filter((e) => e.type === 'eaten');
    expect(events).toMatchObject([{ who: cell.who, by: grazer.who, tag: 'nutrient' }]);
    expect(cell.health).toBe(0);
    expect(swimmer.health).toBe(5);
  });
});

describe('seek_food', () => {
  it('keeps to one of two as far away, though the other comes nearer', () => {
    const world = water();
    const grazer = settle(world, GRAZER, 15, 15);
    const still = { ...CELL, behaviours: [] };
    const first = settle(world, still, 11, 15);
    const other = settle(world, still, 19.5, 15);
    run(world, 12);
    expect(grazer.wantX).toBeLessThan(0);
    other.x = 17.5;
    run(world, 12);
    expect(grazer.wantX).toBeLessThan(0);
    run(world, 240);
    expect(first.health).toBe(0);
  });
});

describe('the crowd', () => {
  it('finds the living within reach, as a look at every one does', () => {
    const world = createWorld({ map: MAPS.living_pool as WorldMap, content: CONTENT, seed: 3 });
    crowdIn(world, world.rng.fork('test'), SWIMMER, 60);
    for (const o of world.organisms) if (o.who % 4 === 0) o.health = 0;
    const crowd = new Crowd(world.map);
    crowd.fill(world.organisms);
    for (const at of world.organisms) {
      const all = world.organisms.filter((o) => o.health > 0 && between(o, at) <= 6).map((o) => o.who);
      expect(crowd.near(at.x, at.y, 6, []).sort((a, b) => a - b)).toEqual(all);
    }
  });
});
