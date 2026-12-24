import { Rng } from '@eb/shared';
import { Biome, Body, Mutation, Objective } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { endRun } from './events';
import { Hasher, hashWorld } from './hash';
import { type InputFrame, NEUTRAL_FRAME } from './input';
import { SYSTEMS, step } from './step';
import { type Content, createWorld, RULES_VERSION, type RunStart, stream, type WorldMap } from './world';

// A hand-written map and content, so the golden hash hangs on no content file: rock (1) round open water (0).
const ROWS = ['11111111', '10000001', '10010001', '10000001', '11111111'];
const MAP: WorldMap = {
  width: 8,
  height: 5,
  cells: [...ROWS.join('')].map(Number),
  start: { x: 1, y: 1 },
  goal: { x: 6, y: 3 },
  spots: [],
  homes: [],
  cols: 1,
  modules: [null],
};
const named = (id: string) => ({ id, name: `test.${id}.name`, hint: `test.${id}.hint` });
const mutation = (id: string, unlock: 'start' | 'research') =>
  Mutation.parse({
    ...named(id),
    clue: `test.${id}.clue`,
    blurb: `test.${id}.blurb`,
    family: 'mobility',
    rarity: 'common',
    ranks: [[{ kind: 'stat', stat: 'speed', mul: 1.1 }]],
    part: { asset: id, socket: 'rear' },
    tags: ['test'],
    nameRoot: 'test',
    unlock,
  });
const CONTENT: Content = {
  bodies: [
    Body.parse({
      ...named('drop'),
      health: 100,
      speed: 3.6,
      accel: 12,
      radius: [0.5],
      speedBySize: [1],
      growAt: [],
      sizeClass: 1,
      evolveAt: [8],
      feedRadius: 0.25,
      detection: 6,
      invulnerable: 45,
      diet: ['nutrient'],
      asset: 'drop',
    }),
  ],
  mutations: [mutation('fin', 'start'), mutation('gill', 'research'), mutation('horn', 'research')],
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
      pressure: { from: 36_000, full: 36_000, cooldown: 1 },
      available: true,
    }),
    populations: [],
  },
  objective: Objective.parse({ ...named('arrive'), steps: [{ kind: 'collect_energy', amount: 1_000_000 }] }),
};

const world = (seed = 7, start?: RunStart, map = MAP) =>
  createWorld({ map, content: CONTENT, seed, ...(start && { start }) });

/** A fixed, varied input log: what a player might do, from its own seed. */
function frames(count: number): InputFrame[] {
  const rng = new Rng('log');
  const out: InputFrame[] = [];
  let frame = NEUTRAL_FRAME;
  for (let i = 0; i < count; i++) {
    if (rng.chance(0.1)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: rng.int(0, 1) };
    out.push(rng.chance(0.002) ? { ...frame, choose: rng.int(0, 2) } : frame);
  }
  return out;
}

function play(log: readonly InputFrame[], seed = 7): string {
  const w = world(seed);
  for (const frame of log) step(w, frame);
  expect(w.step).toBe(log.length);
  return hashWorld(w);
}

const LOG = frames(10_000);
/** Pinned. Changing it on purpose raises RULES_VERSION and says why in the commit. */
const GOLDEN = { rules: 16, hash: '5920686866b34e4c' };

describe('step and hashWorld', () => {
  it('equal seeds and frames give equal hashes over 10,000 steps, and the pinned one', () => {
    const hash = play(LOG);
    expect(play(LOG)).toBe(hash);
    expect({ rules: RULES_VERSION, hash }).toEqual(GOLDEN);
  });

  it('one different frame changes the hash, whatever part of it differs', () => {
    const hash = play(LOG);
    const at = LOG[5_000] as InputFrame;
    const others: InputFrame[] = [
      { ...at, x: at.x === 0 ? 1 : 0 },
      { ...at, y: at.y === 0 ? 1 : 0 },
      { ...at, buttons: at.buttons ^ 1 },
      { ...at, choose: at.choose === 1 ? 2 : 1 },
    ];
    for (const other of others) expect(play(LOG.with(5_000, other))).not.toBe(hash);
  });

  it('a different seed changes the hash', () => {
    expect(play(LOG, 8)).not.toBe(play(LOG, 7));
  });

  it('the hash names the map and the start', () => {
    const base = hashWorld(world());
    const cells = Array.from(MAP.cells).with(10, 1);
    expect(hashWorld(world(7, undefined, { ...MAP, cells }))).not.toBe(base);
    expect(hashWorld(world(7, undefined, { ...MAP, goal: { x: 5, y: 3 } }))).not.toBe(base);
    expect(hashWorld(world(7, { unlocked: ['gill'] }))).not.toBe(base);
    expect(hashWorld(world(7, { adaptation: 'fin' }))).not.toBe(base);
    expect(hashWorld(world(7, { rerolls: 1 }))).not.toBe(base);
    expect(hashWorld(world(7, { deepRanks: true }))).not.toBe(base);
  });

  it('an out-of-range frame is the same as its clamped one', () => {
    expect(play([{ x: 500, y: -500, buttons: 0 }])).toBe(play([{ x: 127, y: -127, buttons: 0 }]));
  });

  it('a button is pressed only in the step it goes down', () => {
    const w = world();
    const pressed = [0, 1, 1, 0, 1].map((buttons) => {
      step(w, { x: 0, y: 0, buttons });
      return w.pressed;
    });
    expect(pressed).toEqual([0, 1, 0, 0, 1]);
  });

  it('names each system once', () => {
    const names = SYSTEMS.map(([name]) => name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('events and the end', () => {
  it('stamps the step, ends once, and an ended world does not change', () => {
    const w = world();
    step(w, NEUTRAL_FRAME);
    endRun(w, 'goal', 6.5, 3.5);
    endRun(w, 'died', 0, 0);
    expect(w.events).toEqual([{ type: 'run_ended', step: 1, reason: 'goal', x: 6.5, y: 3.5 }]);
    const hash = hashWorld(w);
    step(w, { x: 127, y: 0, buttons: 1 });
    expect(w.events).toEqual([]);
    expect(hashWorld(w)).toBe(hash);
  });
});

describe('createWorld', () => {
  it('opens the start mutations and the researched ones, in the content order', () => {
    const ids = (start?: RunStart) => world(7, start).pool.map((m) => m.id);
    expect(ids()).toEqual(['fin']);
    expect(ids({ unlocked: ['horn', 'gill', 'horn'] })).toEqual(['fin', 'gill', 'horn']);
    expect(hashWorld(world(7, { unlocked: ['horn', 'gill'] }))).toBe(
      hashWorld(world(7, { unlocked: ['gill', 'horn', 'gill'] })),
    );
  });

  it('refuses a bad seed, map, start or duplicate content', () => {
    for (const seed of [-1, 0.5, 2 ** 32, Number.NaN]) expect(() => world(seed)).toThrow(/seed/);
    expect(() => world(7, undefined, { ...MAP, cells: [0] })).toThrow(/1 cells/);
    expect(() => world(7, undefined, { ...MAP, start: { x: 8, y: 0 } })).toThrow(/start/);
    expect(() => world(7, undefined, { ...MAP, start: { x: 3, y: 2 } })).toThrow(/does not fit at the start/);
    expect(() => world(7, undefined, { ...MAP, modules: [] })).toThrow(/0 modules/);
    expect(() => world(7, { body: 'nobody' })).toThrow(/no body "nobody"/);
    expect(() => world(7, { unlocked: ['nothing'] })).toThrow(/no mutation "nothing"/);
    expect(() => world(7, { adaptation: 'nothing' })).toThrow(/no mutation "nothing"/);
    const twice = { ...CONTENT, bodies: [...CONTENT.bodies, ...CONTENT.bodies] };
    expect(() => createWorld({ map: MAP, content: twice, seed: 7 })).toThrow(/duplicate body "drop"/);
  });
});

describe('streams', () => {
  it('go on where they stopped, and another stream never shifts them', () => {
    const a = world();
    const b = world();
    const first = [stream(a, 'offer').uint32(), stream(a, 'offer').uint32()];
    stream(b, 'spawn').uint32();
    const second = [stream(b, 'offer').uint32(), stream(b, 'spawn').uint32(), stream(b, 'offer').uint32()];
    expect([second[0], second[2]]).toEqual(first);
    expect(first[0]).not.toBe(first[1]);
  });
});

describe('Hasher', () => {
  it('counts floats by their bits, −0 as 0, and keeps neighbours apart', () => {
    const num = (v: number) => new Hasher().num(v).digest();
    expect(num(0.1 + 0.2)).not.toBe(num(0.3));
    expect(num(-0)).toBe(num(0));
    expect(num(Number.NaN)).toBe(num(0 / 0));
    expect(new Hasher().str('ab').str('c').digest()).not.toBe(new Hasher().str('a').str('bc').digest());
  });
});
