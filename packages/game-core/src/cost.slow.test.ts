// What a step costs here (docs/systems/simulation.md#the-cost). The aim is 0.5 ms on a mid phone with a full
// pool; the limit below is for a developer's machine and leaves room for a phone several times slower.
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

it.each(['first_pool', 'living_pool'])('a step in the %s stays under the aim', (name) => {
  const { frames } = decodeLog(wander.log);
  const perStep: number[] = [];
  for (let round = 0; round < 40; round++) {
    const world = createWorld({ map: MAPS[name] as WorldMap, content: CONTENT, seed: round });
    for (let from = 0; from + BATCH <= frames.length; from += BATCH) {
      const batch = frames.slice(from, from + BATCH);
      const before = performance.now();
      for (const frame of batch) step(world, frame);
      // The first rounds warm the engine up.
      if (round >= 5) perStep.push((performance.now() - before) / BATCH);
    }
  }
  perStep.sort((a, b) => a - b);
  const at = (part: number) => perStep[Math.floor(part * (perStep.length - 1))] as number;
  const us = (ms: number) => `${(ms * 1000).toFixed(2)} µs`;
  console.log(
    `a step in the ${name}: median ${us(at(0.5))}, 99th percentile ${us(at(0.99))} (batches of ${BATCH})`,
  );
  expect(at(0.99)).toBeLessThan(AIM_MS / PHONE);
});
