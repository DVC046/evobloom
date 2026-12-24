import { Rng } from '@eb/shared';
import { Biome, Body, Objective } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../events';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { TOUCH } from '../move/circle';
import { step } from '../step';
import { type Content, createWorld, type World, type WorldMap } from '../world';
import { setSizeClass } from './creature';

const named = (id: string) => ({ id, name: `test.${id}.name`, hint: `test.${id}.hint` });
/** The Primitive Blob's sizes and speeds on the day of writing; its own numbers, so tuning moves no test. */
const BODY = Body.parse({
  ...named('drop'),
  health: 100,
  speed: 3.6,
  accel: 12,
  radius: [0.5, 0.7, 0.95, 1.25, 1.6],
  speedBySize: [1, 0.96, 0.92, 0.86, 0.8],
  growAt: [12, 32, 64, 110],
  sizeClass: 1,
  evolveAt: [8],
  feedRadius: 0.25,
  detection: 6,
  invulnerable: 45,
  diet: ['nutrient'],
  asset: 'drop',
});
const content = (body = BODY): Content => ({
  bodies: [body],
  mutations: [],
  organisms: [],
  resources: [],
  events: [],
  biome: {
    ...Biome.parse({
      ...named('puddle'),
      challenge: 'test.puddle.challenge',
      cols: 2,
      rows: 2,
      populations: [{ organism: 'mote', min: 0, max: 1 }],
      spots: { nutrient: 'crumb', algae: 'crumb', crystal: 'crumb', rare: 'crumb' },
      events: [],
      familyWeights: {},
      calm: 0,
      // no pressure: the fixture is not a pool that grows harder
      pressure: { from: 36_000, full: 36_000, cooldown: 1 },
      available: true,
    }),
    populations: [],
  },
  objective: Objective.parse({ ...named('arrive'), steps: [{ kind: 'collect_energy', amount: 1_000_000 }] }),
});

/** A map from rows of `#` (rock) and `.` (water). */
function mapOf(rows: readonly string[], start = { x: 1, y: 1 }): WorldMap {
  const width = rows[0]?.length ?? 0;
  const cols = Math.ceil(width / 16);
  const modules = Array.from({ length: cols * Math.ceil(rows.length / 16) }, (_, i) => ({
    id: `m${i}`,
    role: 'basin' as const,
  }));
  const cells = [...rows.join('')].map((c) => (c === '#' ? 1 : 0));
  return { width, height: rows.length, cells, start, goal: start, spots: [], homes: [], cols, modules };
}

/** Open water inside a rock border. */
const box = (width: number, height: number): string[] =>
  Array.from({ length: height }, (_, y) =>
    y === 0 || y === height - 1 ? '#'.repeat(width) : `#${'.'.repeat(width - 2)}#`,
  );

function worldOf(map: WorldMap, sizeClass = 1, at?: { x: number; y: number }, body = BODY): World {
  const world = createWorld({ map, content: content(body), seed: 1 });
  setSizeClass(world.creature, body, sizeClass);
  if (at) Object.assign(world.creature, at);
  return world;
}

const push = (x: number, y: number): InputFrame => ({ x, y, buttons: 0 });
function swimFor(world: World, steps: number, frame: InputFrame): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, frame);
    events.push(...world.events);
  }
  return events;
}
const speedOf = ({ creature: c }: World) => Math.sqrt(c.vx * c.vx + c.vy * c.vy);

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

describe('the creature', () => {
  it('starts at rest in the middle of the start cell with the numbers of its body', () => {
    const { creature } = worldOf(mapOf(box(8, 8), { x: 3, y: 4 }));
    expect(creature).toMatchObject({ x: 3.5, y: 4.5, vx: 0, vy: 0, health: 100, sizeClass: 1, radius: 0.5 });
  });

  it('takes radius and speed from its size class, and refuses one the body has not', () => {
    const world = worldOf(mapOf(box(12, 12)), 5, { x: 6, y: 6 });
    expect(world.creature.radius).toBe(1.6);
    expect(world.creature.speed).toBeCloseTo(3.6 * 0.8);
    for (const bad of [0, 6]) expect(() => setSizeClass(world.creature, BODY, bad)).toThrow(/no size class/);
  });

  it('reaches top speed in the steps of its data, never more, and rests as fast', () => {
    const world = worldOf(mapOf(box(40, 5), { x: 2, y: 2 }));
    swimFor(world, 11, push(127, 0));
    expect(speedOf(world)).toBeCloseTo((3.6 * 11) / 12);
    swimFor(world, 1, push(127, 0));
    expect(speedOf(world)).toBeCloseTo(3.6);
    const { x } = world.creature;
    swimFor(world, 60, push(127, 0));
    expect(world.creature.x - x).toBeCloseTo(3.6);
    swimFor(world, 13, NEUTRAL_FRAME);
    expect(speedOf(world)).toBe(0);
  });

  it('swims as fast as the thumb asks', () => {
    const world = worldOf(mapOf(box(40, 5), { x: 2, y: 2 }));
    swimFor(world, 30, push(64, 0));
    expect(speedOf(world)).toBeCloseTo((3.6 * 64) / 127);
  });

  it('looks where it swims and keeps looking there at rest', () => {
    const world = worldOf(mapOf(box(20, 20), { x: 9, y: 9 }));
    for (const [x, y, angle] of [
      [0, 127, Math.PI / 2],
      [-127, 0, Math.PI],
      [127, -127, -Math.PI / 4],
    ] as const) {
      swimFor(world, 30, push(x, y));
      expect(Math.abs(world.creature.facing)).toBeCloseTo(Math.abs(angle), 3);
      expect(Math.sign(world.creature.facing)).toBe(Math.sign(angle));
      const { facing } = world.creature;
      swimFor(world, 30, NEUTRAL_FRAME);
      expect(world.creature.facing).toBeCloseTo(facing, 3);
    }
  });

  it('says which module it enters, the first included, once each', () => {
    const world = worldOf(mapOf(box(48, 6), { x: 2, y: 2 }));
    const events = swimFor(world, 700, push(127, 0));
    expect(events.map((e) => e.type === 'module_entered' && [e.place, e.id])).toEqual([
      [0, 'm0'],
      [1, 'm1'],
      [2, 'm2'],
    ]);
    expect(events[1]?.x).toBeGreaterThanOrEqual(16);
    expect(events[1]?.x).toBeLessThan(16.1);
  });
});

describe('against rock', () => {
  it('is never inside it, from any start, with any input, at any size, for 5,000 steps', () => {
    const rng = new Rng('rock');
    for (let run = 0; run < 20; run++) {
      const sizeClass = (run % 5) + 1;
      const density = sizeClass > 3 ? 0.04 : 0.15;
      const rows = box(20, 20).map((row, y) =>
        [...row].map((c, x) => ((x > 2 || y > 2) && rng.chance(density) ? '#' : c)).join(''),
      );
      const map = mapOf(rows);
      const radius = BODY.radius[sizeClass - 1] as number;
      let at = { x: 0, y: 0 };
      while (toRock(map, at.x, at.y) < radius) at = { x: rng.next() * 20, y: rng.next() * 20 };
      // Every other run at the fastest a body may be, where the longest move holds it.
      const body = run % 2 ? { ...BODY, speed: 20 } : BODY;
      const world = worldOf(map, sizeClass, at, body);
      let frame = NEUTRAL_FRAME;
      let nearest = Number.POSITIVE_INFINITY;
      let travelled = 0;
      for (let i = 0; i < 5_000; i++) {
        if (rng.chance(0.04)) frame = push(rng.int(-127, 127), rng.int(-127, 127));
        const { x, y } = world.creature;
        step(world, frame);
        travelled += Math.abs(world.creature.x - x) + Math.abs(world.creature.y - y);
        nearest = Math.min(nearest, toRock(map, world.creature.x, world.creature.y));
      }
      expect(nearest, `run ${run}`).toBeGreaterThanOrEqual(radius - 2 * TOUCH);
      expect(travelled, `run ${run}`).toBeGreaterThan(5);
    }
  });

  it.each([1, 2, 3, 4, 5])(
    'class %i slides along a wall at the part of its speed that goes along it',
    (c) => {
      const world = worldOf(mapOf(box(60, 12)), c, { x: 4, y: 6 });
      swimFor(world, 180, push(127, 127));
      const { x, radius, speed } = world.creature;
      swimFor(world, 120, push(127, 127));
      expect(world.creature.y).toBeCloseTo(11 - radius, 4);
      expect((world.creature.x - x) / 2).toBeCloseTo(speed * Math.SQRT1_2, 2);
    },
  );

  it('stops in a corner and leaves it at once', () => {
    const world = worldOf(mapOf(box(10, 10)), 2, { x: 5, y: 5 });
    swimFor(world, 200, push(127, 127));
    expect(speedOf(world)).toBeCloseTo(0);
    const { x, y, speed } = world.creature;
    swimFor(world, 72, push(-127, -127));
    // A second at full speed, after the 12 steps it takes to reach it (6.5 steps' worth of way).
    const way = speed * Math.SQRT1_2 * (1 + 6.5 / 60);
    expect(x - world.creature.x).toBeCloseTo(way, 3);
    expect(y - world.creature.y).toBeCloseTo(way, 3);
  });

  // A wall across the map with one gap; the creature aims a little beside its middle.
  const through = (gap: number, sizeClass: number): boolean => {
    const wall = `#######${'.'.repeat(gap)}${'#'.repeat(9 - gap)}`;
    const rows = box(16, 16).map((row, y) => (y === 7 || y === 8 ? wall : row));
    const world = worldOf(mapOf(rows), sizeClass, { x: 7 + gap / 2 + 0.2, y: 4 });
    swimFor(world, 600, push(0, 127));
    return world.creature.y > 9;
  };

  it.each([
    [1, [true, false, false, false, false]],
    [2, [true, true, true, false, false]],
    [3, [true, true, true, true, false]],
    [4, [true, true, true, true, true]],
  ])('a gap of %i cells lets through the classes that are no wider', (gap, passes) => {
    expect([1, 2, 3, 4, 5].map((c) => through(gap, c))).toEqual(passes);
  });
});
