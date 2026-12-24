import { Rng } from '@eb/shared';
import { Organism } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { setSizeClass } from '../creature/creature';
import { PLAYER, stun } from '../damage';
import type { SimEvent } from '../events';
import { CONTENT, MAPS } from '../golden/fixture';
import { hashWorld } from '../hash';
import { NEUTRAL_FRAME } from '../input';
import { fitsAt } from '../move/circle';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import type { Dweller } from './organism';
import { CLEAR_OF_BITERS } from './populate';
import { play, poolOf, type Seen } from './random-pool';

const [MOTE, STALKER, BRUTE] = CONTENT.organisms as [Organism, Organism, Organism];
const GRAZER = Organism.parse({
  ...{
    id: 'grazer',
    name: 'test.grazer.name',
    hint: 'test.grazer.hint',
    clue: 'test.grazer.clue',
    asset: 'grazer',
  },
  ...{ rarity: 'common', role: 'nutrient', sizeClass: 3, radius: 1, health: 80, speed: 1.4 },
  behaviours: [
    { kind: 'seek_food', radius: 8 },
    { kind: 'wander', turn: 180 },
  ],
  diet: ['algae'],
  yields: { energy: 12, biomass: 14 },
});

type Mark = 'organism' | 'hunter' | 'predator';
const MARKS: Record<string, Mark> = { o: 'organism', h: 'hunter', p: 'predator' };

/** `#` rock, `s` the start, `a` algae, `o`, `h`, `p` homes; one of each given organism lives there. */
function worldOf(rows: readonly string[], organisms: readonly Organism[], count = 1, seed = 1): World {
  const width = rows[0]?.length ?? 0;
  const cells = [...rows.join('')];
  const at = (i: number) => ({ x: i % width, y: Math.floor(i / width) });
  const start = at(cells.indexOf('s'));
  const cols = Math.ceil(width / 16);
  const map: WorldMap = {
    ...{ width, height: rows.length, start, goal: start, cols },
    cells: cells.map((c) => (c === '#' ? 1 : 0)),
    spots: cells.flatMap((c, i) => (c === 'a' ? [{ kind: 'algae' as const, ...at(i) }] : [])),
    homes: cells.flatMap((c, i) => (MARKS[c] ? [{ kind: MARKS[c], ...at(i) }] : [])),
    modules: Array(cols * Math.ceil(rows.length / 16)).fill(null),
  };
  const populations = organisms.map((o) => ({ organism: o.id, min: count, max: count }));
  return createWorld({
    ...{ map, seed },
    content: { ...CONTENT, organisms, biome: { ...CONTENT.biome, populations } },
  });
}

const open = (marks: Record<string, [number, number]>, size = 30): string[] => {
  const rows = Array.from({ length: size }, () => Array<string>(size).fill('.'));
  for (const [mark, [x, y]] of Object.entries(marks)) (rows[y] as string[])[x] = mark;
  return rows.map((r) => r.join(''));
};
const one = (world: World, who = 0) => world.organisms[who] as Dweller;

function run(world: World, steps: number, each?: () => void): SimEvent[] {
  const out: SimEvent[] = [];
  for (let i = 0; i < steps; i++) {
    step(world, NEUTRAL_FRAME);
    out.push(...world.events);
    each?.();
  }
  return out;
}

describe('who lives in a pool', () => {
  it('the populations within their numbers, clear of rock, biters far from the start and the goal', () => {
    for (let seed = 0; seed < 100; seed++) {
      const world = createWorld({ map: MAPS.living_pool as WorldMap, content: CONTENT, seed });
      const { map, organisms } = world;
      const count = (id: string) => organisms.filter((o) => o.id === id).length;
      expect(count('mote')).toBeGreaterThanOrEqual(10);
      expect(count('mote')).toBeLessThanOrEqual(14);
      expect([2, 3]).toContain(count('stalker'));
      expect(count('brute')).toBe(1);
      organisms.forEach((o, i) => {
        expect(o.who).toBe(i);
        expect(fitsAt(map, o.x, o.y, o.radius)).toBe(true);
        for (const p of o.bite ? [map.start, map.goal] : []) {
          // It may be pushed a little off its cell's centre.
          const [dx, dy] = [o.x - p.x - 0.5, o.y - p.y - 0.5];
          expect(Math.sqrt(dx * dx + dy * dy)).toBeGreaterThan(CLEAR_OF_BITERS - 1);
        }
      });
    }
  });

  it('a biter takes a den of its own kind where there is one', () => {
    const world = worldOf(open({ s: [2, 2], h: [5, 5], o: [25, 25] }), [STALKER]);
    expect(one(world)).toMatchObject({ x: 5.5, y: 5.5 });
  });

  it('refuses a population the content has not', () => {
    const map = MAPS.living_pool as WorldMap;
    expect(() => createWorld({ map, content: { ...CONTENT, organisms: [MOTE] }, seed: 1 })).toThrow(
      /no organism "stalker"/,
    );
  });
});

describe('hunting', () => {
  it('chases what is smaller, warns and bites it', () => {
    const world = worldOf(open({ s: [15, 15], h: [10, 15] }), [STALKER]);
    const types = run(world, 240).map((e) => e.type);
    expect(types).toContain('warning_started');
    expect(types.indexOf('damaged')).toBeGreaterThan(types.indexOf('warning_started'));
  });

  it('leaves alone what is as large, what is out of its sight and what is behind rock', () => {
    const large = worldOf(open({ s: [15, 15], h: [10, 15] }), [STALKER]);
    setSizeClass(large.creature, large.body, 2);
    run(large, 1);
    expect(one(large).prey).not.toBe(PLAYER);

    const far = worldOf(open({ s: [15, 15], h: [8, 15] }), [STALKER]);
    run(far, 1);
    expect(one(far).prey).not.toBe(PLAYER);

    const rows = open({ s: [15, 15], h: [10, 15] }).map((r) => `${r.slice(0, 12)}#${r.slice(13)}`);
    const hidden = worldOf(rows, [STALKER]);
    run(hidden, 1);
    expect(one(hidden).prey).not.toBe(PLAYER);
  });

  it('gives up after its steps, then leaves its prey alone as long', () => {
    const world = worldOf(open({ s: [15, 15], h: [10, 15] }), [STALKER]);
    const { creature } = world;
    // A prey that always stays just out of reach.
    const flee = () => {
      creature.x = one(world).x + 4;
      creature.y = one(world).y;
    };
    flee();
    run(world, 240, flee);
    expect(one(world).prey).toBe(PLAYER);
    run(world, 1, flee);
    expect(one(world).prey).not.toBe(PLAYER);
    const asked: number[] = [];
    run(world, 239, () => asked.push(one(world).prey));
    expect(asked).not.toContain(PLAYER);
  });

  it('eats other organisms by the same rule', () => {
    let caught = 0;
    for (let seed = 0; seed < 10; seed++) {
      const world = worldOf(open({ s: [2, 2], h: [17, 20], p: [22, 20] }), [STALKER, BRUTE], 1, seed);
      const died = run(world, 900).filter((e) => e.type === 'died');
      if (died.length === 0) continue;
      // A stalker born again at its den out of sight may be eaten in turn.
      expect(died[0]).toMatchObject({ who: 0, by: 1, id: 'brute' });
      expect(died.every((e) => e.type === 'died' && e.by === 1)).toBe(true);
      expect(one(world, 0).health).toBe(0);
      caught++;
    }
    expect(caught).toBeGreaterThan(2);
  });

  it('stands still while stunned', () => {
    const world = worldOf(open({ s: [15, 15], h: [10, 15] }), [STALKER]);
    run(world, 20);
    const { x, y } = one(world);
    stun(world, one(world), 30);
    run(world, 30);
    expect(one(world)).toMatchObject({ x, y });
    run(world, 10);
    expect(one(world).x).toBeGreaterThan(x);
  });
});

describe('food and organisms', () => {
  it('a mote drifts slowly and is absorbed whole', () => {
    const world = worldOf(open({ s: [15, 15], o: [25, 25] }), [MOTE]);
    const mote = one(world);
    const from = { x: mote.x, y: mote.y };
    run(world, 300);
    const far = Math.sqrt((mote.x - from.x) ** 2 + (mote.y - from.y) ** 2);
    expect(far).toBeGreaterThan(0.2);
    expect(far).toBeLessThanOrEqual(1.5 + 1e-9);
    world.creature.x = mote.x;
    world.creature.y = mote.y;
    const events = run(world, 2);
    expect(events).toMatchObject([
      { type: 'eaten', who: 0, by: PLAYER, id: 'mote', tag: 'nutrient', biomass: 2 },
      { type: 'energy_collected', amount: 2, total: 2 },
      { type: 'discovered', kind: 'organism', id: 'mote' },
    ]);
    expect(world.creature).toMatchObject({ biomass: 2, energy: 2 });
  });

  it('the creature absorbs a hunter only once it is larger', () => {
    const world = worldOf(open({ s: [15, 15], h: [16, 15] }), [STALKER]);
    setSizeClass(world.creature, world.body, 2);
    const mayEatIt = { ...world.creature, diet: ['organism' as const] };
    Object.assign(world.creature, mayEatIt);
    expect(run(world, 1)).toEqual(expect.not.arrayContaining([expect.objectContaining({ type: 'eaten' })]));
    setSizeClass(world.creature, world.body, 3);
    expect(run(world, 1)).toContainEqual(expect.objectContaining({ type: 'eaten', id: 'stalker' }));
  });

  it('who seeks food swims to it and grazes it bite by bite', () => {
    const world = worldOf(open({ s: [2, 2], o: [20, 20], a: [25, 20] }), [GRAZER]);
    run(world, 420);
    expect(world.food.left[0]).toBe(0);
    expect(one(world).health).toBe(80);
  });
});

describe('random pools', () => {
  it('nobody is stuck, in rock or out of its territory, over 40 runs', () => {
    const seen: Seen = { bites: 0, hunted: 0, eaten: 0, born: 0 };
    for (let seed = 0; seed < 40; seed++) play(seed, 1_800, seen, seed % 2 === 0);
    expect(seen.bites).toBeGreaterThan(5);
    expect(seen.hunted).toBeGreaterThan(5);
  }, 60_000);

  it('equal seeds give equal hashes, others do not', () => {
    const end = (seed: number) => {
      const world = createWorld({ map: poolOf(new Rng(seed)), content: CONTENT, seed });
      run(world, 900);
      return hashWorld(world);
    };
    for (let seed = 0; seed < 5; seed++) expect(end(seed)).toBe(end(seed));
    expect(end(1)).not.toBe(end(2));
  });
});
