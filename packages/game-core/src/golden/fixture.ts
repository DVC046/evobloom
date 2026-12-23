// What the golden runs and the cost test play on: the first pool and the Blob as they were when this was
// written, frozen here so that tuning a content file moves no golden hash. For tests only.
import { Biome, Body, Objective } from '@eb/shared/schemas';
import type { Content, WorldMap } from '../world';

const named = (id: string) => ({ id, name: `test.${id}.name`, hint: `test.${id}.hint` });

/** `firstPool` of @eb/worldgen: `#` rock, `s` the start, `g` the goal. */
const FIRST_POOL = [
  '################################',
  '#..............##..............#',
  '#..............##........##....#',
  '#.....##.......##.......###....#',
  '#....###.......##..............#',
  '#..............##..............#',
  '#........s.....................#',
  '#.....................##.......#',
  '#.....................##.......#',
  '#..............................#',
  '#..##..........##..............#',
  '#..##..........##.....#........#',
  '#..............##....###.......#',
  '#..............##..............#',
  '#..............##..............#',
  '######....############....######',
  '######....############....######',
  '#..............##..............#',
  '#..............##..............#',
  '#..............##...##....##...#',
  '#.....##.......##..............#',
  '#.....##.......##..............#',
  '#..............................#',
  '#......................g.......#',
  '#..............................#',
  '#..............................#',
  '#..##..........##..............#',
  '#..##..........##...##....##...#',
  '#..............##..............#',
  '#........##....##..............#',
  '#.........#....##..............#',
  '################################',
];

function cellOf(rows: readonly string[], mark: string) {
  const y = rows.findIndex((row) => row.includes(mark));
  return { x: rows[y]?.indexOf(mark) ?? -1, y };
}

/** The map samples a golden file names. */
export const MAPS: Readonly<Record<string, WorldMap>> = {
  first_pool: {
    width: 32,
    height: 32,
    cells: [...FIRST_POOL.join('')].map((c) => (c === '#' ? 1 : 0)),
    start: cellOf(FIRST_POOL, 's'),
    goal: cellOf(FIRST_POOL, 'g'),
    cols: 2,
    modules: [
      { id: 'a', role: 'start' },
      { id: 'b', role: 'basin' },
      { id: 'c', role: 'garden' },
      { id: 'd', role: 'goal' },
    ],
  },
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
      diet: ['nutrient'],
      asset: 'drop',
    }),
  ],
  mutations: [],
  organisms: [],
  resources: [],
  events: [],
  biome: Biome.parse({
    ...named('puddle'),
    challenge: 'test.puddle.challenge',
    cols: 2,
    rows: 2,
    populations: [{ organism: 'mote', min: 0, max: 1 }],
    spots: { nutrient: 'crumb', algae: 'crumb', crystal: 'crumb', rare: 'crumb' },
    events: [],
    familyWeights: {},
    calm: 0,
    available: true,
  }),
  objective: Objective.parse({ ...named('arrive'), steps: [{ kind: 'reach_goal', hold: 60 }] }),
};
