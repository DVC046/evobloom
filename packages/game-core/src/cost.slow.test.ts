// What a step costs here (docs/systems/simulation.md#the-cost). Other programs can only make a step look dearer,
// never cheaper: every round plays the same run, and each batch of steps counts with its fastest round. A fixed
// piece of work timed beside it, the yardstick, takes the machine's own speed out of the comparison, and its load:
// a machine busy with other work (an e2e run beside it) slows both alike, so the aim is counted in yardsticks too.
import type { Organism } from '@eb/shared/schemas';
import { expect, it } from 'vitest';
import wander from './golden/first_pool_wander.json';
import { CONTENT, MAPS } from './golden/fixture';
import { decodeLog } from './log';
import { CELL, crowdIn, GRAZER, SWIMMER } from './organisms/random-pool';
import { step } from './step';
import { createWorld, type World, type WorldMap } from './world';

// Packages compile without the DOM's and Node's types; both have these two.
const { performance, console } = globalThis as unknown as {
  performance: { now(): number };
  console: { log(line: string): void };
};

const AIM_MS = 0.5;
/** A mid phone is taken as up to this many times slower: a guess until M0.G1 measures one. */
const PHONE = 8;
/** The yardstick's time on the machine the aim was set on (i5-10400, 2026-12-25, beside other work): the aim in yardsticks. */
const YARDSTICK_MS = 0.14;
const BATCH = 100;
const ROUNDS = 40;
/** A step may cost this many times its `usual` before the test fails: under 2, so a step twice as dear does. */
const SLOWER = 1.5;

const points = Array.from({ length: 200 }, (_, i) => ({ x: (i * 37) % 101, y: (i * 53) % 97, near: 0 }));

/** The yardstick: every point looks at every other, as organisms do. Changing it changes every `usual`. */
function yardstick(): void {
  for (const a of points) {
    a.near = 0;
    for (const b of points) {
      const d = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
      if (d < 20) a.near += d;
    }
  }
}

function timed(work: () => void): number {
  const before = performance.now();
  work();
  return performance.now() - before;
}

const mean = (all: readonly number[]) => all.reduce((sum, one) => sum + one, 0) / all.length;

const start = (name: string) => createWorld({ map: MAPS[name] as WorldMap, content: CONTENT, seed: 5 });

/** Four living pools side by side of 300 things: the 52 organisms a biome holds at most, and food. */
function fullPool(): World {
  const { width, height, cells, homes, spots, modules, ...rest } = MAPS.living_pool as WorldMap;
  const four = Array.from({ length: 4 }, (_, i) => ({ x: (i % 2) * width, y: Math.floor(i / 2) * height }));
  const map: WorldMap = {
    ...{ ...rest, width: width * 2, height: height * 2, cols: 4, homes: [] },
    cells: Array.from({ length: width * height * 4 }, (_, i) => {
      const x = i % (width * 2);
      const y = Math.floor(i / (width * 2));
      return cells[(y % height) * width + (x % width)] as number;
    }),
    spots: four
      .flatMap((at) =>
        [0, 1].flatMap((aside) => spots.map((s) => ({ ...s, x: s.x + at.x + aside, y: s.y + at.y }))),
      )
      .slice(0, 248),
    modules: Array(16).fill(null),
  };
  const world = createWorld({ map, content: CONTENT, seed: 5 });
  const [, stalker, brute] = CONTENT.organisms as [Organism, Organism, Organism];
  const rng = world.rng.fork('crowd');
  crowdIn(world, rng, CELL, 30);
  crowdIn(world, rng, SWIMMER, 14);
  crowdIn(world, rng, GRAZER, 3);
  crowdIn(world, rng, stalker, 4);
  crowdIn(world, rng, brute, 1);
  world.creature.health = 1_000_000;
  return world;
}

/** Whoever died lives again and whoever was born goes: a full pool stays as full as it was. */
function refill({ organisms }: World, count: number): void {
  organisms.length = count;
  for (const o of organisms) if (o.health <= 0) o.health = o.kind.health;
}

// `usual`: a step's cost in thousandths of the yardstick. A step dearer on purpose gets a new one, from the printed line.
it.each([
  { name: 'first_pool', usual: 14, rounds: ROUNDS, make: () => start('first_pool') },
  { name: 'living_pool', usual: 128, rounds: ROUNDS, make: () => start('living_pool') },
  { name: 'full_pool', usual: 640, rounds: 12, make: fullPool },
])(
  'a step in the $name costs what it did, and the small pools stay under the aim',
  ({ name, usual, rounds, make }) => {
    const { frames } = decodeLog(wander.log);
    const batches = Math.floor(frames.length / BATCH);
    const steps = new Array<number>(batches).fill(Number.POSITIVE_INFINITY);
    const yards = new Array<number>(batches).fill(Number.POSITIVE_INFINITY);
    for (let round = 0; round < rounds; round++) {
      const world = make();
      const count = world.organisms.length;
      for (let i = 0; i < batches; i++) {
        const batch = frames.slice(i * BATCH, (i + 1) * BATCH);
        const took = timed(() => {
          for (const frame of batch) step(world, frame);
        });
        steps[i] = Math.min(steps[i] as number, took / BATCH);
        if (name === 'full_pool') refill(world, count);
        yards[i] = Math.min(yards[i] as number, timed(yardstick));
      }
    }
    const dearest = Math.max(...steps);
    const cost = (1000 * mean(steps)) / mean(yards);
    const us = (ms: number) => `${(ms * 1000).toFixed(2)} µs`;
    console.log(
      `a step in the ${name}: ${us(mean(steps))}, dearest ${BATCH} steps ${us(dearest)}, ` +
        `yardstick ${us(mean(yards))}, cost ${cost.toFixed(1)} (usual ${usual})`,
    );
    // Vitest wraps every import, which makes the full pool some five times dearer than the built game: its time against the
    // aim is measured on a bundle (docs/systems/simulation.md#the-cost), here only its cost.
    if (name !== 'full_pool') expect(dearest / mean(yards)).toBeLessThan(AIM_MS / PHONE / YARDSTICK_MS);
    expect(cost).toBeLessThan(usual * SLOWER);
  },
);
