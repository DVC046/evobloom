// What the golden runs and the cost test play on: the first pool and the Blob as they were when this was
// written, frozen here so that tuning a content file moves no golden hash. For tests only.
import { Biome, Body, EcoEvent, Mutation, Objective, Organism, Resource } from '@eb/shared/schemas';
import type { Content, WorldMap } from '../world';

const named = (id: string) => ({ id, name: `test.${id}.name`, hint: `test.${id}.hint` });
/** What can be discovered has a clue too. */
const clued = (id: string) => ({ ...named(id), clue: `test.${id}.clue` });

/** `firstPool` of @eb/worldgen: `#` rock, `s` the start, `g` the goal, `n` and `a` food. */
const FIRST_POOL = [
  '################################',
  '#..............##..............#',
  '#..n......a....##..n.....##....#',
  '#.....##.......##.......###....#',
  '#....###...n...##..............#',
  '#..............##..........n...#',
  '#..n.....s..........n..........#',
  '#.....................##.......#',
  '#......n..............##..n....#',
  '#..............................#',
  '#..##..........##..n...........#',
  '#..##.....n....##.....#........#',
  '#..............##....###...a...#',
  '#....a.........##..........n...#',
  '#..............##..............#',
  '######....############....######',
  '######....############....######',
  '#..............##..............#',
  '#..a....a...a..##..n........n..#',
  '#..............##...##....##...#',
  '#.a...##...a...##..............#',
  '#.....##.......##..............#',
  '#..a.......a...................#',
  '#......................g.......#',
  '#...a..........................#',
  '#........a.....................#',
  '#..##..........##..............#',
  '#..##..a...a...##...##....##...#',
  '#..............##..n........n..#',
  '#...a....##..a.##..............#',
  '#.........#....##..............#',
  '################################',
];

function cellOf(rows: readonly string[], mark: string) {
  const y = rows.findIndex((row) => row.includes(mark));
  return { x: rows[y]?.indexOf(mark) ?? -1, y };
}

const SPOTS = { n: 'nutrient', a: 'algae' } as const;

/** Where the sample's modules put organisms (`o` of @eb/worldgen's first pool). */
const HOMES = [
  [29, 3],
  [20, 5],
  [6, 9],
  [25, 9],
  [7, 23],
  [11, 24],
  [23, 28],
].map(([x = 0, y = 0]) => ({ kind: 'organism' as const, x, y }));

const PLACE = {
  ...{ width: 32, height: 32, cols: 2 },
  cells: [...FIRST_POOL.join('')].map((c) => (c === '#' ? 1 : 0)),
  start: cellOf(FIRST_POOL, 's'),
  goal: cellOf(FIRST_POOL, 'g'),
  spots: FIRST_POOL.flatMap((row, y) =>
    [...row].flatMap((c, x) => (c === 'n' || c === 'a' ? [{ kind: SPOTS[c], x, y }] : [])),
  ),
  modules: [
    { id: 'a', role: 'start' },
    { id: 'b', role: 'basin' },
    { id: 'c', role: 'garden' },
    { id: 'd', role: 'goal' },
  ],
} as const;

/** The map samples a golden file names: the first pool without organisms and with them. */
export const MAPS: Readonly<Record<string, WorldMap>> = {
  first_pool: { ...PLACE, homes: [] },
  living_pool: { ...PLACE, homes: HOMES },
};

export const CONTENT: Content = {
  bodies: [
    Body.parse({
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
      diet: ['nutrient', 'algae'],
      asset: 'drop',
    }),
  ],
  mutations: [],
  organisms: [
    Organism.parse({
      ...clued('mote'),
      ...{ rarity: 'common', role: 'nutrient', sizeClass: 0, radius: 0.35, health: 1, speed: 0.3 },
      behaviours: [{ kind: 'drift', speed: 0.3 }],
      diet: [],
      yields: { energy: 2, biomass: 2 },
      asset: 'mote',
    }),
    Organism.parse({
      ...clued('stalker'),
      ...{ rarity: 'common', role: 'hunter', sizeClass: 2, radius: 0.6, health: 30, speed: 3.2 },
      behaviours: [
        { kind: 'hunt', radius: 6, giveUp: 240 },
        { kind: 'wander', turn: 90 },
      ],
      diet: ['organism'],
      yields: { energy: 8, biomass: 6 },
      attack: { damage: 15, warn: 36, reach: 1.2, lunge: 7, cooldown: 90 },
      asset: 'stalker',
    }),
    Organism.parse({
      ...clued('brute'),
      ...{ rarity: 'uncommon', role: 'predator', sizeClass: 4, radius: 1.4, health: 160, speed: 2.6 },
      behaviours: [
        { kind: 'hunt', radius: 8, giveUp: 300 },
        { kind: 'territory', radius: 10 },
        { kind: 'wander', turn: 240 },
      ],
      diet: ['organism'],
      yields: { energy: 30, biomass: 30 },
      attack: { damage: 35, warn: 48, reach: 2, lunge: 8, cooldown: 150 },
      asset: 'brute',
    }),
  ],
  resources: [
    Resource.parse({
      ...named('crumb'),
      food: 'nutrient',
      energy: 1,
      biomass: 1,
      radius: 0.15,
      bites: 1,
      regrow: 600,
      asset: 'crumb',
    }),
    Resource.parse({
      ...named('tuft'),
      food: 'algae',
      energy: 6,
      biomass: 6,
      radius: 0.6,
      bites: 6,
      biteEvery: 15,
      regrow: 1800,
      asset: 'tuft',
    }),
  ],
  events: [],
  biome: Biome.parse({
    ...named('puddle'),
    challenge: 'test.puddle.challenge',
    cols: 2,
    rows: 2,
    populations: [
      { organism: 'mote', min: 10, max: 14 },
      { organism: 'stalker', min: 2, max: 3 },
      { organism: 'brute', min: 1, max: 1 },
    ],
    spots: { nutrient: 'crumb', algae: 'tuft', crystal: 'crumb', rare: 'crumb' },
    events: [],
    familyWeights: {},
    calm: 0,
    // no pressure: the fixture is not a pool that grows harder
    pressure: { from: 36_000, full: 36_000, cooldown: 1 },
    available: true,
  }),
  // Never done, so that a run is as long as its log; `WHOLE` is one to win.
  objective: Objective.parse({ ...named('endless'), steps: [{ kind: 'collect_energy', amount: 1_000_000 }] }),
};

/** Each of its own family and socket, so that the offer shows all three (docs/systems/creature.md#the-offer). */
const part = (id: string, family: string, socket: string, effect: object) =>
  Mutation.parse({
    ...{ ...clued(id), blurb: `test.${id}.blurb`, family, rarity: 'common', tags: ['test'] },
    ...{ part: { asset: id, socket }, nameRoot: 'test', unlock: 'start', ranks: [[effect]] },
  });

/** The same content with mutations to choose and an objective of all three kinds of step. */
export const WHOLE: Content = {
  ...CONTENT,
  bodies: CONTENT.bodies.map((body) => ({ ...body, evolveAt: [2, 8] })),
  mutations: [
    part('fin', 'mobility', 'rear', { kind: 'stat', stat: 'speed', mul: 1.12 }),
    part('shell', 'defense', 'skin', { kind: 'stat', stat: 'max_health', add: 25 }),
    part('pore', 'absorption', 'front', { kind: 'magnet', radius: 2, pull: 3 }),
  ],
  objective: Objective.parse({
    ...named('arrive'),
    steps: [
      { kind: 'collect_energy', amount: 5 },
      { kind: 'evolve', count: 2 },
      { kind: 'reach_goal', hold: 60, radius: 2 },
    ],
  }),
};

const kind = (id: string, rest: object) =>
  Organism.parse({ ...clued(id), asset: id, rarity: 'common', diet: [], ...rest });

/** The same content with every role of the MVP: what grazes, what schools and flees, what bursts on touch. */
export const LIVING: Content = {
  ...CONTENT,
  organisms: [
    ...CONTENT.organisms,
    kind('grazer', {
      ...{ role: 'grazer', sizeClass: 3, radius: 1, health: 80, speed: 1.4, diet: ['algae', 'nutrient'] },
      behaviours: [
        { kind: 'seek_food', radius: 8 },
        { kind: 'wander', turn: 180 },
      ],
      yields: { energy: 12, biomass: 14 },
    }),
    kind('minnow', {
      ...{ role: 'passive', sizeClass: 1, radius: 0.3, health: 5, speed: 4.2, diet: ['nutrient'] },
      behaviours: [
        { kind: 'flee', radius: 4 },
        { kind: 'school', radius: 3 },
        { kind: 'wander', turn: 60 },
      ],
      yields: { energy: 5, biomass: 4 },
    }),
    kind('puff', {
      ...{ role: 'drifter', sizeClass: 2, radius: 0.7, health: 20, speed: 0.5 },
      behaviours: [{ kind: 'drift', speed: 0.5 }],
      yields: { energy: 6, biomass: 3 },
      onTouch: { kind: 'spore_cloud', radius: 2, warn: 40, duration: 240, damage: 6, slow: 0.5 },
    }),
  ],
  biome: {
    ...CONTENT.biome,
    populations: [
      ...CONTENT.biome.populations,
      { organism: 'grazer', min: 2, max: 3 },
      { organism: 'minnow', min: 8, max: 12 },
      { organism: 'puff', min: 2, max: 4 },
    ],
  },
};

/** Short, close together and soon, so that a run of a minute has all three. */
const event = (id: string, effect: object) =>
  EcoEvent.parse({ ...clued(id), warn: 180, duration: 400, cooldown: 2400, earliest: 60, weight: 1, effect });

/** The same content with the three events of the MVP, and one who comes only with the surge. */
export const LIVELY: Content = {
  ...LIVING,
  organisms: [
    ...LIVING.organisms,
    kind('glint', {
      ...{ role: 'passive', sizeClass: 1, radius: 0.35, health: 8, speed: 4.8 },
      behaviours: [
        { kind: 'flee', radius: 5 },
        { kind: 'wander', turn: 45 },
      ],
      yields: { energy: 12, biomass: 4 },
      appearsWhen: { event: 'spark' },
    }),
  ],
  resources: [
    ...LIVING.resources,
    Resource.parse({
      ...{ ...named('shard'), food: 'crystal', energy: 5, biomass: 1, radius: 0.3, bites: 1, asset: 'shard' },
    }),
  ],
  events: [
    event('feast', { kind: 'bloom', resource: 'crumb', count: 40 }),
    event('raid', { kind: 'migration', organism: 'brute', count: 2 }),
    event('spark', { kind: 'surge', resource: 'shard', perSpot: 3 }),
  ],
  biome: {
    ...LIVING.biome,
    populations: [...LIVING.biome.populations, { organism: 'glint', min: 1, max: 2 }],
    spots: { ...LIVING.biome.spots, crystal: 'shard' },
    events: ['feast', 'raid', 'spark'],
  },
};

/** The contents a golden file names. */
export const CONTENTS: Readonly<Record<string, Content>> = {
  plain: CONTENT,
  whole: WHOLE,
  living: LIVING,
  lively: LIVELY,
};
