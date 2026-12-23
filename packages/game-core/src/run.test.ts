import { describe, expect, it } from 'vitest';
import { endRun, type SimEvent } from './events';
import crossing from './golden/first_pool_crossing.json';
import wander from './golden/first_pool_wander.json';
import { CONTENT, MAPS } from './golden/fixture';
import living from './golden/living_pool_wander.json';
import { hashWorld } from './hash';
import { NEUTRAL_FRAME } from './input';
import { decodeLog, encodeLog } from './log';
import { run } from './run';
import { step } from './step';
import { createWorld, RULES_VERSION, type WorldMap } from './world';

/** A golden run: a map sample of golden/fixture.ts, a seed, a log and the hash it ends on. */
interface Golden {
  map: string;
  seed: number;
  log: string;
  hash: string;
}
const GOLDEN: Record<string, Golden> = {
  first_pool_crossing: crossing,
  first_pool_wander: wander,
  living_pool_wander: living,
};

const optionsOf = (golden: Golden) => ({
  map: MAPS[golden.map] as WorldMap,
  content: CONTENT,
  seed: golden.seed,
});

describe.each(Object.entries(GOLDEN))('the golden run %s', (name, golden) => {
  it('ends on its hash (after a change of the rules on purpose: docs/systems/simulation.md#golden-runs)', async () => {
    // The log is spelled again with today's rules, so `vitest -u` pins both.
    const log = encodeLog(decodeLog(golden.log).frames);
    const hash = hashWorld(run({ ...optionsOf(golden), log }));
    await expect(`${JSON.stringify({ ...golden, log, hash }, null, 2)}\n`).toMatchFileSnapshot(
      `./golden/${name}.json`,
    );
  });

  it('played step by step gives the hash and the events of the replay', () => {
    const played: SimEvent[] = [];
    const world = createWorld(optionsOf(golden));
    for (const frame of decodeLog(golden.log).frames) {
      step(world, frame);
      played.push(...world.events);
    }
    const replayed: SimEvent[] = [];
    const end = run({ ...optionsOf(golden), log: golden.log, onStep: (w) => replayed.push(...w.events) });
    expect(hashWorld(end)).toBe(hashWorld(world));
    expect(replayed).toEqual(played);
    expect(played.length).toBeGreaterThan(0);
  });
});

describe('run', () => {
  it('the crossing reaches the goal cell', () => {
    const { creature, map } = run({ ...optionsOf(crossing), log: crossing.log });
    expect({ x: Math.floor(creature.x), y: Math.floor(creature.y) }).toEqual(map.goal);
  });

  it('the wander eats in bites and finds food grown back', () => {
    const eaten = new Map<number, number>();
    const world = run({
      ...optionsOf(wander),
      log: wander.log,
      onStep: (w) => {
        for (const e of w.events)
          if (e.type === 'fed' && e.left === 0) eaten.set(e.food, (eaten.get(e.food) ?? 0) + 1);
      },
    });
    expect(eaten.size).toBeGreaterThan(1);
    expect(Math.max(...eaten.values())).toBeGreaterThan(1);
    expect(world.creature.energy).toBeGreaterThan(0);
  });

  it('the living pool hunts, warns first, and gives moving food', () => {
    const types = new Set<string>();
    run({
      ...optionsOf(living),
      log: living.log,
      onStep: (w) => {
        for (const e of w.events) types.add(e.type);
      },
    });
    expect([...types]).toEqual(expect.arrayContaining(['eaten', 'warning_started', 'damaged']));
  });

  it('refuses a bad log and one of other rules', () => {
    const options = optionsOf(crossing);
    expect(() => run({ ...options, log: 'nonsense' })).toThrow(/decodeLog/);
    const other = encodeLog([NEUTRAL_FRAME], RULES_VERSION + 1);
    expect(() => run({ ...options, log: other })).toThrow(/rules/);
  });

  it('stops where the run ends', () => {
    const log = encodeLog(Array(10).fill(NEUTRAL_FRAME));
    let steps = 0;
    const end = run({
      ...optionsOf(crossing),
      log,
      onStep: (w) => {
        steps += 1;
        if (w.step === 4) endRun(w, 'died', 0, 0);
      },
    });
    expect([steps, end.step]).toEqual([4, 4]);
  });
});
