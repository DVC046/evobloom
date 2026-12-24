import { describe, expect, it } from 'vitest';
import { PLAYER } from './damage';
import { endRun, type SimEvent } from './events';
import crossing from './golden/first_pool_crossing.json';
import wander from './golden/first_pool_wander.json';
import { CONTENTS, MAPS } from './golden/fixture';
import lively from './golden/lively_pool_events.json';
import spores from './golden/living_pool_spores.json';
import living from './golden/living_pool_wander.json';
import whole from './golden/living_pool_whole.json';
import lost from './golden/run_lost.json';
import quit from './golden/run_quit.json';
import won from './golden/run_won.json';
import { hashWorld } from './hash';
import { NEUTRAL_FRAME } from './input';
import { decodeLog, encodeLog } from './log';
import { run } from './run';
import { step } from './step';
import { RunTally } from './summary';
import { type Content, createWorld, RULES_VERSION, type World, type WorldMap } from './world';

/** A golden run: a map sample and a content (`plain` when left out) of golden/fixture.ts, a seed, a log and the hash it ends on. */
interface Golden {
  map: string;
  content?: string;
  seed: number;
  log: string;
  hash: string;
  /** What the run met, in its order (discover.ts): `kind:id`, comma-separated (Biome keeps a string as it is). */
  discoveries?: string;
}
const GOLDEN: Record<string, Golden> = {
  first_pool_crossing: crossing,
  first_pool_wander: wander,
  living_pool_wander: living,
  living_pool_whole: whole,
  living_pool_spores: spores,
  lively_pool_events: lively,
  run_won: won,
  run_lost: lost,
  run_quit: quit,
};

const optionsOf = (golden: Golden) => ({
  map: MAPS[golden.map] as WorldMap,
  content: CONTENTS[golden.content ?? 'plain'] as Content,
  seed: golden.seed,
  // The full game: what research gives a run's offers.
  start: { rerolls: 1, deepRanks: true },
});

describe.each(Object.entries(GOLDEN))('the golden run %s', (name, golden) => {
  it('ends on its hash and lists its discoveries (a change of the rules on purpose: docs/systems/simulation.md#golden-runs)', async () => {
    // The log is spelled again with today's rules, so `vitest -u` pins all three.
    const log = encodeLog(decodeLog(golden.log).frames);
    const met: string[] = [];
    const onStep = (w: World) => {
      for (const e of w.events) if (e.type === 'discovered') met.push(`${e.kind}:${e.id}`);
    };
    const hash = hashWorld(run({ ...optionsOf(golden), log, onStep }));
    const discoveries = met.join(', ');
    await expect(`${JSON.stringify({ ...golden, log, hash, discoveries }, null, 2)}\n`).toMatchFileSnapshot(
      `./golden/${name}.json`,
    );
  });

  it('played step by step gives the hash, the events and the summary of the replay', () => {
    const played: SimEvent[] = [];
    const live = new RunTally();
    const world = createWorld(optionsOf(golden));
    for (const frame of decodeLog(golden.log).frames) {
      step(world, frame);
      played.push(...world.events);
      live.take(world);
    }
    const replayed: SimEvent[] = [];
    const again = new RunTally();
    const onStep = (w: World) => {
      replayed.push(...w.events);
      again.take(w);
    };
    const end = run({ ...optionsOf(golden), log: golden.log, onStep });
    expect(again.summary(end)).toEqual(live.summary(world));
    expect(hashWorld(end)).toBe(hashWorld(world));
    expect(replayed).toEqual(played);
    expect(played.length).toBeGreaterThan(0);
  });
});

describe('run', () => {
  it('every role of the MVP does as its row says: the drifter swells, bursts and is escaped, the others swim', () => {
    const events: SimEvent[] = [];
    const world = createWorld(optionsOf(spores));
    const from = world.organisms.map((o) => ({ x: o.x, y: o.y }));
    for (const frame of decodeLog(spores.log).frames) {
      step(world, frame);
      events.push(...world.events);
    }
    const warned = events.find((e) => e.type === 'warning_started' && e.id === 'puff');
    const burst = events.find((e) => e.type === 'spore_burst');
    expect(burst?.step).toBe((warned?.step ?? 0) + 40);
    expect(events.some((e) => e.type === 'damaged' && e.who === PLAYER)).toBe(false);
    const moved = (id: string) =>
      Math.max(
        ...world.organisms
          .filter((o) => o.id === id)
          .map((o) => Math.hypot(o.x - (from[o.who]?.x ?? o.x), o.y - (from[o.who]?.y ?? o.y))),
      );
    const seconds = world.step / 60;
    // Grazers and swimmers go where they want; a drifter no faster than its 0.5 u/s.
    expect(moved('minnow')).toBeGreaterThan(5);
    expect(moved('grazer')).toBeGreaterThan(1);
    expect(moved('puff')).toBeGreaterThan(0.5);
    expect(moved('puff')).toBeLessThanOrEqual(0.5 * seconds);
  });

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

  it('the lively pool has all three events, each warned, begun and ended', () => {
    const seen: string[] = [];
    let brought = 0;
    run({
      ...optionsOf(lively),
      log: lively.log,
      onStep: (w) => {
        for (const e of w.events) {
          if (e.type === 'event_warned' || e.type === 'event_started' || e.type === 'event_ended')
            seen.push(`${e.id} ${e.type}`);
          if (e.type === 'fed' && e.food >= w.food.spots) brought++;
        }
      },
    });
    const whole = (id: string) => ['warned', 'started', 'ended'].map((what) => `${id} event_${what}`);
    expect(seen).toEqual(['feast', 'spark', 'raid'].flatMap(whole));
    expect(brought).toBeGreaterThan(0);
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

describe('the endings', () => {
  const summaryOf = (golden: Golden) => {
    const tally = new RunTally();
    return tally.summary(run({ ...optionsOf(golden), log: golden.log, onStep: (w) => tally.take(w) }));
  };

  it('won: every step of the objective, what it grew, and nothing hurt it', () => {
    expect(summaryOf(won)).toEqual({
      ...{ seed: 7, rules: RULES_VERSION, body: 'drop', outcome: 'goal', steps: 543 },
      ...{ sizeClass: 2, energy: 17, biomass: 17 },
      mutations: [
        { id: 'pore', rank: 1 },
        { id: 'fin', rank: 1 },
      ],
      objective: { done: 3, of: 3 },
      // Bites of three tufts, none eaten up.
      eaten: [{ id: 'tuft', count: 0, biomass: 17 }],
      ...{ choices: 2, discoveries: ['pore', 'fin'] },
      ...{ hurtBy: [], killedBy: null },
    });
  });

  it('lost: what hurt it, what killed it and what it ate', () => {
    const summary = summaryOf(lost);
    expect(summary).toMatchObject({ outcome: 'died', killedBy: 'stalker', objective: { done: 0, of: 3 } });
    expect(summary.hurtBy).toEqual([{ id: 'stalker', hits: 7, damage: 100 }]);
    expect(summary.eaten).toEqual([
      { id: 'mote', count: 1, biomass: 2 },
      { id: 'crumb', count: 1, biomass: 1 },
    ]);
  });

  it('given up, before a choice was made', () => {
    expect(summaryOf(quit)).toMatchObject({ outcome: 'quit', mutations: [], killedBy: null });
  });

  it('a summary is plain data', () => {
    const summary = summaryOf(lost);
    expect(JSON.parse(JSON.stringify(summary))).toEqual(summary);
  });
});
