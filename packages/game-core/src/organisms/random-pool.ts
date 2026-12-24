// Random pools and random runs that watch every organism. For tests only.
import type { Rng } from '@eb/shared';
import { Rng as Random } from '@eb/shared';
import { Organism } from '@eb/shared/schemas';
import { isAttacking } from '../attack/attack';
import { CONTENT, MAPS } from '../golden/fixture';
import { type InputFrame, NEUTRAL_FRAME } from '../input';
import { fitsAt } from '../move/circle';
import { step } from '../step';
import { createWorld, type World, type WorldMap } from '../world';
import { createDweller, type Dweller, isBiter } from './organism';

/**
 * Every so many steps each organism must have been somewhere this far (u) from where it was. What drifts
 * (under 1 u per second) may turn about between two rocks for longer.
 */
const WINDOW = 600;
const DRIFT_WINDOW = 1_800;
const SOMEWHERE = 0.5;

/** The living pool with up to 40 more rocks, none beside the start, and dens at some homes. */
export function poolOf(rng: Rng): WorldMap {
  const base = MAPS.living_pool as WorldMap;
  const cells = Array.from(base.cells);
  for (let i = rng.int(0, 40); i > 0; i--) {
    const x = rng.int(1, base.width - 2);
    const y = rng.int(1, base.height - 2);
    const taken = [base.start, ...base.homes, ...base.spots].some(
      (c) => Math.abs(c.x - x) <= 1 && Math.abs(c.y - y) <= 1,
    );
    if (!taken) cells[y * base.width + x] = 1;
  }
  return { ...base, cells };
}

const kind = (id: string, rest: object) =>
  Organism.parse({
    ...{
      id,
      name: `test.${id}.name`,
      hint: `test.${id}.hint`,
      clue: `test.${id}.clue`,
      asset: id,
      rarity: 'common',
    },
    ...{ diet: [], yields: { energy: 2, biomass: 2 }, ...rest },
  });

/** The kinds the golden fixture has not: what divides, what schools and flees, what grazes. */
export const CELL = kind('cell', {
  ...{ role: 'nutrient', sizeClass: 0, radius: 0.35, health: 1, speed: 0.3 },
  behaviours: [
    { kind: 'divide', every: 600, cap: 30 },
    { kind: 'drift', speed: 0.3 },
  ],
});
export const SWIMMER = kind('swimmer', {
  ...{ role: 'passive', sizeClass: 1, radius: 0.3, health: 5, speed: 4.2, diet: ['nutrient'] },
  behaviours: [
    { kind: 'flee', radius: 4 },
    { kind: 'school', radius: 3 },
    { kind: 'wander', turn: 60 },
  ],
});
export const GRAZER = kind('grazer', {
  ...{ role: 'grazer', sizeClass: 3, radius: 1, health: 80, speed: 1.4, diet: ['algae', 'nutrient'] },
  behaviours: [
    { kind: 'seek_food', radius: 8 },
    { kind: 'wander', turn: 180 },
  ],
});

/** One more organism in a world, at a place (u). */
export function settle(world: World, data: Organism, x: number, y: number): Dweller {
  const d = createDweller(world.organisms.length, data, x, y);
  world.organisms.push(d);
  return d;
}

/** So many more of a kind at random places with a little room round them. */
export function crowdIn(world: World, rng: Rng, data: Organism, count: number): void {
  const { map } = world;
  for (let placed = 0, tries = 0; placed < count && tries < count * 200; tries++) {
    const x = rng.range(1, map.width - 1);
    const y = rng.range(1, map.height - 1);
    if (!fitsAt(map, x, y, data.radius + 0.75)) continue;
    settle(world, data, x, y).heading = rng.range(-3, 3);
    placed++;
  }
}

export interface Seen {
  bites: number;
  hunted: number;
  eaten: number;
  born: number;
}

/** Plays a run with random input; throws when an organism is stuck, in rock or beyond its territory. */
export function play(seed: number, steps: number, seen: Seen, lively = false): void {
  const rng = new Random(`pool ${seed}`);
  const world = createWorld({ map: poolOf(rng), content: CONTENT, seed });
  if (lively) {
    crowdIn(world, rng, CELL, 12);
    crowdIn(world, rng, SWIMMER, 12);
    crowdIn(world, rng, GRAZER, 3);
  }
  // It lives on, so that every run is as long and the biters stay busy.
  world.creature.health = 1_000_000;
  const { organisms, map } = world;
  const from: { x: number; y: number; far: number }[] = [];
  let frame: InputFrame = NEUTRAL_FRAME;
  for (let i = 1; i <= steps; i++) {
    if (rng.chance(0.03)) frame = { x: rng.int(-127, 127), y: rng.int(-127, 127), buttons: 0 };
    step(world, frame);
    for (const e of world.events) {
      if (e.type === 'damaged') seen.bites++;
      if (e.type === 'died') seen.hunted++;
      if (e.type === 'eaten' && e.by !== world.creature.who) seen.eaten++;
      if (e.type === 'divided') seen.born++;
    }
    for (const o of organisms) {
      if (o.health <= 0) continue;
      const fail = (why: string) => new Error(`seed ${seed}, step ${i}: ${o.id} ${o.who} ${why}`);
      if (!fitsAt(map, o.x, o.y, o.radius)) throw fail('is in rock');
      const den = Math.sqrt((o.x - o.denX) * (o.x - o.denX) + (o.y - o.denY) * (o.y - o.denY));
      if (den > o.range + 1e-9) throw fail(`is ${den} u from its den`);
      from[o.who] ??= { x: o.x, y: o.y, far: SOMEWHERE };
      const f = from[o.who] as { x: number; y: number; far: number };
      f.far = Math.max(f.far, Math.abs(o.x - f.x), Math.abs(o.y - f.y));
      if (i % (o.kind.speed < 1 ? DRIFT_WINDOW : WINDOW) !== 0) continue;
      if (f.far < SOMEWHERE && !(isBiter(o) && isAttacking(o))) throw fail(`is stuck at ${o.x}, ${o.y}`);
      from[o.who] = { x: o.x, y: o.y, far: 0 };
    }
  }
}
