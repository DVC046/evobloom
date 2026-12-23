import { Rng } from '@eb/shared';
import { type FoodTag, Resource } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../events';
import { mayEat } from '../feed';
import { CONTENT } from '../golden/fixture';
import { hashWorld } from '../hash';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { fitsAt } from '../move/circle';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { NEVER, shareOf } from './food';
import { NearGrid } from './grid';

const resource = (id: string, food: FoodTag, more: object) =>
  Resource.parse({
    ...{ id, name: `test.${id}.name`, hint: `test.${id}.hint`, asset: id },
    ...{ food, energy: 1, biomass: 1, radius: 0.25, bites: 1, ...more },
  });
const CRUMB = resource('crumb', 'nutrient', { regrow: 40 });
const TUFT = resource('tuft', 'algae', {
  energy: 5,
  biomass: 3,
  radius: 0.75,
  bites: 3,
  biteEvery: 10,
  regrow: 90,
});
const SHARD = resource('shard', 'crystal', { energy: 5, biomass: 0 });
const [BODY] = CONTENT.bodies;
if (!BODY) throw new Error('the fixture has a body');
const CONTENTS = {
  ...CONTENT,
  // Its reach is 0.75 u: 0.5 and 0.25.
  bodies: [{ ...BODY, diet: ['nutrient', 'algae', 'crystal'] as FoodTag[] }],
  resources: [CRUMB, TUFT, SHARD],
  biome: { ...CONTENT.biome, spots: { nutrient: 'crumb', algae: 'tuft', crystal: 'shard', rare: 'shard' } },
};
const KINDS = { n: 'nutrient', a: 'algae', c: 'crystal' } as const;

/** A map from rows of `#` (rock), `.` (water), `s` (the start) and food (`n`, `a`, `c`). */
function mapOf(rows: readonly string[]): WorldMap {
  const cells = [...rows.join('')];
  const width = rows[0]?.length ?? 0;
  const at = (i: number) => ({ x: i % width, y: Math.floor(i / width) });
  const start = at(cells.indexOf('s'));
  const cols = Math.ceil(width / 16);
  return {
    ...{ width, height: rows.length, start, goal: start, cols },
    cells: cells.map((c) => (c === '#' ? 1 : 0)),
    spots: cells.flatMap((c, i) => (c in KINDS ? [{ kind: KINDS[c as keyof typeof KINDS], ...at(i) }] : [])),
    homes: [],
    modules: Array(cols * Math.ceil(rows.length / 16)).fill(null),
  };
}

const poolOf = (rows: readonly string[], diet?: FoodTag[]): World => {
  const bodies = diet ? [{ ...BODY, diet }] : CONTENTS.bodies;
  return createWorld({ map: mapOf(rows), content: { ...CONTENTS, bodies }, seed: 1 });
};

/** Steps with one frame; returns every event but the modules'. */
function play(world: World, steps: number, frame: InputFrame = NEUTRAL_FRAME): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, frame);
    events.push(...world.events.filter((e) => e.type !== 'module_entered'));
  }
  return events;
}

const EAST: InputFrame = { x: 127, y: 0, buttons: 0 };

describe('feeding', () => {
  it('absorbs what it touches: biomass, energy and both events at the food', () => {
    const w = poolOf(['#####', '#sn.#', '#####']);
    expect(play(w, 5)).toEqual([
      { type: 'fed', step: 0, x: 2.5, y: 1.5, food: 0, id: 'crumb', tag: 'nutrient', biomass: 1, left: 0 },
      { type: 'energy_collected', step: 0, x: 2.5, y: 1.5, amount: 1, total: 1 },
    ]);
    expect([w.creature.biomass, w.creature.energy]).toEqual([1, 1]);
  });

  it('reaches food at the very edge, and none beyond it', () => {
    // 0.5 + 0.25 + 0.25: the crumb one cell on is touched exactly.
    expect(play(poolOf(['#####', '#sn.#', '#####']), 1)).toHaveLength(2);
    const off = poolOf(['#####', '#sn.#', '#####']);
    off.creature.x -= 1e-9;
    // Clear of the wall, so the step does not push it back.
    off.creature.radius -= 1e-9;
    expect(play(off, 1)).toEqual([]);
  });

  it('passes through food outside its diet, as if it were not there', () => {
    const through = poolOf(['##########', '#s.n.a...#', '##########'], ['crystal']);
    const open = poolOf(['##########', '#s.......#', '##########'], ['crystal']);
    expect(play(through, 200, EAST)).toEqual([]);
    play(open, 200, EAST);
    expect(through.creature).toEqual(open.creature);
    expect([...through.food.left]).toEqual([1, 3]);
  });

  it('by diet, and organisms only of a smaller size class', () => {
    const eater = { diet: ['algae', 'organism'] as FoodTag[], sizeClass: 2 };
    expect(mayEat(eater, { food: 'algae' })).toBe(true);
    expect(mayEat(eater, { food: 'crystal' })).toBe(false);
    expect([1, 2, 3].map((sizeClass) => mayEat(eater, { food: 'organism', sizeClass }))).toEqual([
      true,
      false,
      false,
    ]);
    expect(mayEat({ ...eater, diet: ['algae'] }, { food: 'organism', sizeClass: 1 })).toBe(false);
  });
});

describe('bites', () => {
  it('come at their pace, and their shares add up to the whole', () => {
    const w = poolOf(['######', '#sa..#', '#....#', '######']);
    const fed = play(w, 60).filter((e) => e.type === 'fed');
    expect(fed.map((e) => [e.step, e.left, e.biomass])).toEqual([
      [0, 2, 1],
      [10, 1, 1],
      [20, 0, 1],
    ]);
    expect([w.creature.biomass, w.creature.energy]).toEqual([3, 5]);
  });

  it('shares are whole and complete for every amount and count', () => {
    for (let amount = 0; amount <= 50; amount++)
      for (let bites = 1; bites <= 20; bites++) {
        const shares = Array.from({ length: bites }, (_, i) => shareOf(amount, i, bites));
        expect(shares.reduce((a, b) => a + b, 0)).toBe(amount);
        expect(Math.max(...shares) - Math.min(...shares)).toBeLessThanOrEqual(1);
      }
  });

  it('left half eaten stays half eaten', () => {
    const w = poolOf(['#########', '#sa.....#', '#.......#', '#########']);
    play(w, 1);
    w.creature.x = 7.5;
    play(w, 300);
    expect(w.food.left[0]).toBe(2);
  });
});

describe('regrowth', () => {
  it('is whole again at its spot exactly `regrow` steps after the last bite', () => {
    const w = poolOf(['#####', '#sn.#', '#####']);
    const steps = play(w, 100).flatMap((e) => (e.type === 'fed' ? [e.step] : []));
    expect(steps).toEqual([0, 40, 80]);
  });

  it('is seen on the step before it can be eaten, not sooner', () => {
    const w = poolOf(['#####', '#sn.#', '#####']);
    play(w, 39);
    expect(w.food.left[0]).toBe(0);
    play(w, 1);
    expect(w.food.left[0]).toBe(1);
  });

  it('does not come without `regrow`', () => {
    const w = poolOf(['#####', '#sc.#', '#####']);
    const events = play(w, 2_000);
    expect(events.filter((e) => e.type === 'fed')).toHaveLength(1);
    expect(w.food.ready[0]).toBe(NEVER);
  });
});

describe('places', () => {
  it('never in rock: clear of it wherever its own cell and the next leave room', () => {
    const rng = new Rng('food-places');
    let pushed = 0;
    for (let round = 0; round < 200; round++) {
      const rows = Array.from({ length: 12 }, (_, y) =>
        Array.from({ length: 12 }, (_, x) => {
          if (x === 1 && y === 1) return 's';
          if (x === 0 || y === 0 || x === 11 || y === 11 || rng.chance(0.12)) return '#';
          return rng.pick(['.', '.', '.', 'n', 'a', 'c']);
        }).join(''),
      );
      const { food, map } = poolOf(rows);
      for (let i = 0; i < food.count; i++) {
        const [x, y] = [food.x[i] as number, food.y[i] as number];
        expect(fitsAt(map, x, y, 0.01)).toBe(true);
        const spot = map.spots[i] as { x: number; y: number };
        const radius = food.kinds[i]?.radius ?? 0;
        if (x !== spot.x + 0.5 || y !== spot.y + 0.5) {
          pushed++;
          expect(fitsAt(map, x, y, radius)).toBe(true);
        }
        if (radius <= 0.5) expect([x, y]).toEqual([spot.x + 0.5, spot.y + 0.5]);
      }
    }
    expect(pushed).toBeGreaterThan(50);
  });

  it('refuses a spot in rock and a resource that is not there', () => {
    const map = mapOf(['#####', '#sn.#', '#####']);
    const inRock = { ...map, spots: [{ kind: 'nutrient' as const, x: 0, y: 0 }] };
    expect(() => createWorld({ map: inRock, content: CONTENTS, seed: 1 })).toThrow(
      /spot \(0, 0\) is in rock/,
    );
    const none = { ...CONTENTS, resources: [] };
    expect(() => createWorld({ map, content: none, seed: 1 })).toThrow(/no resource "crumb"/);
  });
});

describe('the hash', () => {
  it('names the food: its spots, its bites, its return', () => {
    const rows = ['#######', '#s..na#', '#.....#', '#######'];
    const base = hashWorld(poolOf(rows));
    expect(hashWorld(poolOf(rows))).toBe(base);
    expect(hashWorld(poolOf(rows.with(1, '#s..an#')))).not.toBe(base);
    for (const part of ['left', 'ready'] as const) {
      const w = poolOf(rows);
      w.food[part][1] = 7;
      expect(hashWorld(w)).not.toBe(base);
    }
  });
});

describe('NearGrid', () => {
  it('finds what a look at everything finds, in one order, after every fill', () => {
    const rng = new Rng('near');
    const size = { width: 37, height: 21 };
    const grid = new NearGrid(size);
    for (let round = 0; round < 50; round++) {
      const count = rng.int(0, 120);
      const xs = Array.from({ length: count }, () => rng.range(-1, size.width + 1));
      const ys = Array.from({ length: count }, () => rng.range(-1, size.height + 1));
      grid.fill(xs, ys);
      for (let look = 0; look < 20; look++) {
        const [x, y, reach] = [rng.range(-3, 40), rng.range(-3, 24), rng.range(0, 9)];
        const all = xs.flatMap((_, i) => {
          const dx = (xs[i] as number) - x;
          const dy = (ys[i] as number) - y;
          return dx * dx + dy * dy <= reach * reach ? [i] : [];
        });
        const found = grid.near(x, y, reach);
        expect([...found].sort((a, b) => a - b)).toEqual(all);
        expect(grid.near(x, y, reach)).toEqual(found);
      }
    }
  });

  it('goes row by row of its cells, then by index', () => {
    const grid = new NearGrid({ width: 8, height: 8 });
    grid.fill([6, 1, 6, 2], [1, 6, 2, 1]);
    expect(grid.near(4, 4, 9)).toEqual([3, 0, 2, 1]);
  });
});
