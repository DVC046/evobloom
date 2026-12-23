import { Rng } from '@eb/shared';
import { describe, expect, it } from 'vitest';
import { CONTENT } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { TOUCH } from '../move/circle';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';

const [BODY] = CONTENT.bodies;
if (!BODY) throw new Error('the fixture has a body');
const EAST: InputFrame = { x: 127, y: 0, buttons: 0 };

/** A map without food from rows of `#` (rock) and `.` (water). */
function mapOf(rows: readonly string[], start: { x: number; y: number }): WorldMap {
  const width = rows[0]?.length ?? 0;
  const cols = Math.ceil(width / 16);
  return {
    ...{ width, height: rows.length, start, goal: start, spots: [], homes: [], cols },
    cells: [...rows.join('')].map((c) => (c === '#' ? 1 : 0)),
    modules: Array(cols * Math.ceil(rows.length / 16)).fill(null),
  };
}
const worldOf = (map: WorldMap): World => createWorld({ map, content: CONTENT, seed: 1 });
const openWater = (): World => worldOf(mapOf(Array(12).fill('.'.repeat(12)), { x: 6, y: 6 }));

/** Steps with one frame; returns the classes it grew to, each with its step. */
function play(world: World, steps: number, frame: InputFrame = NEUTRAL_FRAME): [number, number][] {
  const grown: [number, number][] = [];
  for (let i = 0; i < steps; i++) {
    step(world, frame);
    for (const e of world.events) if (e.type === 'grew') grown.push([e.step, e.sizeClass]);
  }
  return grown;
}

/** The distance from a point to the nearest rock, over every cell: slow, and not the code under test. */
function toRock(map: WorldMap, x: number, y: number): number {
  let best = Math.min(x, y, map.width - x, map.height - y);
  for (let i = 0; i < map.cells.length; i++) {
    if (map.cells[i] !== 1) continue;
    const cx = i % map.width;
    const cy = Math.floor(i / map.width);
    const dx = Math.max(cx - x, 0, x - cx - 1);
    const dy = Math.max(cy - y, 0, y - cy - 1);
    best = Math.min(best, Math.sqrt(dx * dx + dy * dy));
  }
  return best;
}

describe('growth', () => {
  it('reaches each size class at its biomass, not one below, with its radius and speed', () => {
    const world = openWater();
    const { creature } = world;
    BODY.growAt.forEach((at, i) => {
      creature.biomass = at - 1;
      expect(play(world, 5)).toEqual([]);
      creature.biomass = at;
      expect(play(world, 5)).toEqual([[world.step - 5, i + 2]]);
      expect(creature.radius).toBe(BODY.radius[i + 1]);
      expect(creature.speed).toBeCloseTo(BODY.speed * (BODY.speedBySize[i + 1] as number));
    });
  });

  it('says where it grew', () => {
    const world = openWater();
    world.creature.biomass = 12;
    step(world, NEUTRAL_FRAME);
    expect(world.events).toContainEqual({ type: 'grew', step: 0, x: 6.5, y: 6.5, sizeClass: 2 });
  });

  it('after a great meal grows one class a step, and class 5 is the ceiling', () => {
    const world = openWater();
    world.creature.biomass = 1_000_000;
    expect(play(world, 60)).toEqual([
      [0, 2],
      [1, 3],
      [2, 4],
      [3, 5],
    ]);
  });

  it('waits in a tunnel that is too narrow and grows on the way out', () => {
    // A tunnel of 2 u, which holds class 3, into open water from x = 12.
    const rows = Array.from(
      { length: 12 },
      (_, y) => (y === 5 || y === 6 ? '.' : '#').repeat(12) + '.'.repeat(12),
    );
    const world = worldOf(mapOf(rows, { x: 2, y: 5 }));
    world.creature.y = 6;
    world.creature.biomass = 64;
    expect(play(world, 60).map(([, c]) => c)).toEqual([2, 3]);
    expect(play(world, 400, EAST).map(([, c]) => c)).toEqual([4]);
    expect(world.creature.x).toBeGreaterThan(12);
  });

  it('never puts the creature into rock, in random tunnels with rooms', () => {
    const rng = new Rng('tunnels');
    const size = 24;
    let grown = 0;
    let waited = 0;
    for (let run = 0; run < 30; run++) {
      const cells = Array.from({ length: size }, () => Array<string>(size).fill('#'));
      const carve = (x: number, y: number, side: number) => {
        for (let cy = y; cy < y + side; cy++)
          for (let cx = x; cx < x + side; cx++) if (cells[cy]?.[cx]) (cells[cy] as string[])[cx] = '.';
      };
      // A walk of tunnels 1 or 2 u wide; now and then a room.
      const start = { x: 11, y: 11 };
      let { x, y } = start;
      for (let leg = 0; leg < 30; leg++) {
        const width = rng.chance(0.2) ? 1 : 2;
        const [dx, dy] = rng.chance(0.5) ? [rng.chance(0.5) ? 1 : -1, 0] : [0, rng.chance(0.5) ? 1 : -1];
        for (let i = rng.int(2, 6); i > 0; i--) {
          carve(x, y, width);
          x = Math.min(Math.max(x + dx, 1), size - 3);
          y = Math.min(Math.max(y + dy, 1), size - 3);
        }
        carve(x, y, rng.chance(0.2) ? 5 : 2);
      }
      const map = mapOf(
        cells.map((row) => row.join('')),
        start,
      );
      const world = worldOf(map);
      const { creature } = world;
      let frame = NEUTRAL_FRAME;
      let nearest = Number.POSITIVE_INFINITY;
      for (let i = 0; i < 2_000; i++) {
        if (rng.chance(0.05)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: 0 };
        if (rng.chance(0.1)) creature.biomass += 1;
        const before = creature.sizeClass;
        step(world, frame);
        const due = BODY.growAt[before - 1];
        if (creature.sizeClass > before) grown += 1;
        else if (due !== undefined && creature.biomass >= due) waited += 1;
        nearest = Math.min(nearest, toRock(map, creature.x, creature.y) - creature.radius);
      }
      expect(nearest, `run ${run}`).toBeGreaterThanOrEqual(-2 * TOUCH);
    }
    // Both happened often enough to mean something.
    expect(grown).toBeGreaterThan(30);
    expect(waited).toBeGreaterThan(1_000);
  });
});
