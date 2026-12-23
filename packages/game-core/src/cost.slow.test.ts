// What a step costs here (docs/systems/simulation.md#the-cost). Other programs can only make a step look dearer,
// never cheaper: every round plays the same run, and each batch of steps counts with its fastest round. A fixed
// piece of work timed beside it, the yardstick, takes the machine's own speed out of the comparison.
import { expect, it } from 'vitest';
import wander from './golden/first_pool_wander.json';
import { CONTENT, MAPS } from './golden/fixture';
import { decodeLog } from './log';
import { step } from './step';
import { createWorld, type WorldMap } from './world';

// Packages compile without the DOM's and Node's types; both have these two.
const { performance, console } = globalThis as unknown as {
  performance: { now(): number };
  console: { log(line: string): void };
};

const AIM_MS = 0.5;
/** A mid phone is taken as up to this many times slower: a guess until M0.G1 measures one. */
const PHONE = 8;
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

// `usual`: a step's cost in thousandths of the yardstick. A step dearer on purpose gets a new one, from the printed line.
it.each([
  { name: 'first_pool', usual: 11 },
  { name: 'living_pool', usual: 91 },
])('a step in the $name costs what it did, and stays under the aim', ({ name, usual }) => {
  const { frames } = decodeLog(wander.log);
  const batches = Math.floor(frames.length / BATCH);
  const steps = new Array<number>(batches).fill(Number.POSITIVE_INFINITY);
  const yards = new Array<number>(batches).fill(Number.POSITIVE_INFINITY);
  for (let round = 0; round < ROUNDS; round++) {
    const world = createWorld({ map: MAPS[name] as WorldMap, content: CONTENT, seed: 5 });
    for (let i = 0; i < batches; i++) {
      const batch = frames.slice(i * BATCH, (i + 1) * BATCH);
      const took = timed(() => {
        for (const frame of batch) step(world, frame);
      });
      steps[i] = Math.min(steps[i] as number, took / BATCH);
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
  expect(dearest).toBeLessThan(AIM_MS / PHONE);
  expect(cost).toBeLessThan(usual * SLOWER);
});
