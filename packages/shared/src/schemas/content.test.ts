import { describe, expect, it } from 'vitest';
import { canonicalJson } from '../canonical';
import { Body, type MapModule, Mutation, moduleProblems, Organism, Resource } from './index';

const hunter = {
  id: 'small_hunter',
  name: 'organism.small_hunter.name',
  hint: 'organism.small_hunter.hint',
  clue: 'organism.small_hunter.clue',
  rarity: 'common',
  role: 'hunter',
  sizeClass: 2,
  radius: 0.6,
  health: 30,
  speed: 3.2,
  behaviours: [
    { kind: 'hunt', radius: 6, giveUp: 240 },
    { kind: 'wander', turn: 90 },
  ],
  diet: ['organism'],
  yields: { energy: 8, biomass: 6 },
  attack: { damage: 15, warn: 36, reach: 1.2, lunge: 7, cooldown: 90 },
  asset: 'small_hunter',
};

describe('the fairness floors in the organism schema', () => {
  it('accepts a biter that warns and rests', () => {
    expect(Organism.safeParse(hunter).success).toBe(true);
  });

  it('refuses a short warning, a bite too hard and a biter that never rests', () => {
    for (const attack of [{ warn: 29 }, { damage: 41 }, { cooldown: 20 }]) {
      const bad = { ...hunter, attack: { ...hunter.attack, ...attack } };
      expect(Organism.safeParse(bad).success, JSON.stringify(attack)).toBe(false);
    }
  });
});

describe('clues', () => {
  it('are refused missing from what can be discovered', () => {
    const { clue: _, ...unclued } = hunter;
    expect(Organism.safeParse(unclued).success).toBe(false);
    const matter = {
      ...{ id: 'rare_matter', name: 'resource.rare_matter.name', hint: 'resource.rare_matter.hint' },
      ...{ food: 'rare', energy: 8, biomass: 4, radius: 0.3, bites: 1, asset: 'rare_matter' },
    };
    expect(Resource.safeParse(matter).success, 'plain food needs none').toBe(true);
    expect(Resource.safeParse({ ...matter, discovery: true }).success).toBe(false);
    expect(
      Resource.safeParse({ ...matter, discovery: true, clue: 'resource.rare_matter.clue' }).success,
    ).toBe(true);
  });
});

describe('the body schema', () => {
  const blob = {
    id: 'primitive_blob',
    name: 'body.primitive_blob.name',
    hint: 'body.primitive_blob.hint',
    health: 100,
    speed: 3.6,
    accel: 12,
    radius: [0.5, 0.7, 0.95],
    speedBySize: [1, 0.95, 0.9],
    growAt: [12, 30],
    sizeClass: 1,
    evolveAt: [10, 25, 45],
    feedRadius: 0.25,
    detection: 6,
    invulnerable: 45,
    diet: ['nutrient'],
    asset: 'primitive_blob',
  };

  it('needs a radius and a speed for every size class it grows through', () => {
    expect(Body.safeParse(blob).success).toBe(true);
    expect(Body.safeParse({ ...blob, growAt: [12] }).success).toBe(false);
    expect(Body.safeParse({ ...blob, evolveAt: [10, 10] }).success).toBe(false);
    expect(Body.safeParse({ ...blob, sizeClass: 4 }).success).toBe(false);
  });
});

describe('mutations', () => {
  it('take effect primitives only, a rank at a time', () => {
    const tail = {
      id: 'propulsion_tail',
      name: 'mutation.propulsion_tail.name',
      hint: 'mutation.propulsion_tail.hint',
      clue: 'mutation.propulsion_tail.clue',
      blurb: 'mutation.propulsion_tail.blurb',
      family: 'mobility',
      rarity: 'common',
      ranks: [[{ kind: 'stat', stat: 'speed', mul: 1.15 }]],
      part: { asset: 'propulsion_tail', socket: 'rear' },
      tags: ['motion'],
      nameRoot: 'velo',
      unlock: 'start',
    };
    expect(Mutation.safeParse(tail).success).toBe(true);
    expect(Mutation.safeParse({ ...tail, ranks: [[{ kind: 'teleport' }]] }).success).toBe(false);
    expect(Mutation.safeParse({ ...tail, ranks: [[], [], [], []] }).success).toBe(false);
  });
});

describe('map modules', () => {
  const wall = '################';
  const door = '######....######';
  const open = '#..............#';
  const module: MapModule = {
    id: 'test_basin',
    biome: 'primordial_pools',
    role: 'basin',
    weight: 1,
    doors: ['n', 's'],
    cells: [door, ...Array.from({ length: 14 }, () => open), door],
  };

  it('are closed except at their doors', () => {
    expect(moduleProblems(module)).toEqual([]);
    expect(moduleProblems({ ...module, doors: ['n'] })).toContain('edge s is open at 6 outside a door');
    expect(moduleProblems({ ...module, doors: ['n', 's', 'e'] })).toContain('door e is closed at 6');
    expect(moduleProblems({ ...module, cells: [wall, ...module.cells.slice(1)] })).toContain(
      'door n is closed at 6',
    );
  });

  it('mark a start only in a start module, and know their legend', () => {
    const marked = [door, `#s${open.slice(2)}`, ...Array.from({ length: 13 }, () => open), door];
    expect(moduleProblems({ ...module, cells: marked })).toContain('only a start module marks a start (s)');
    expect(moduleProblems({ ...module, role: 'start', cells: marked })).toEqual([]);
    expect(
      moduleProblems({ ...module, cells: [door, `#?${open.slice(2)}`, ...module.cells.slice(2)] }),
    ).toContain('row 1 has "?", not in the legend');
  });
});

describe('canonical JSON', () => {
  it('orders keys, so equal content hashes equal', () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 3, c: 4 }] })).toBe('{"a":[2,{"c":4,"d":3}],"b":1}');
  });
});
