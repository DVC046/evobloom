// Who lives in a pool when a run begins (docs/systems/ecosystem.md#who-lives-in-a-pool): the biome's
// populations, each at its homes on the map.
import { type Cell, dcos, dsin, type Rng, TAU } from '@eb/shared';
import type { Biome, Organism, Role } from '@eb/shared/schemas';
import { fitsAt, moveCircle } from '../move/circle';
import type { WorldMap } from '../world';
import { createDweller, type Dweller } from './organism';
import { sees } from './sight';

/** Where each role lives: the kind of home its modules mark (`o`, `h`, `p`; the Archive's Field Notes read it). */
export const HOMES: Record<Role, WorldMap['homes'][number]['kind']> = {
  nutrient: 'organism',
  passive: 'organism',
  grazer: 'organism',
  drifter: 'organism',
  hunter: 'hunter',
  predator: 'predator',
};

/**
 * What hurts lives at least this far from the start and the goal (u): a biter without a den of its own kind
 * takes another home so far away, and what bursts on touch only homes so far away.
 */
export const CLEAR_OF_BITERS = 12;
/** What does not bite begins this close round its home (u). */
const SPREAD = 1.5;
const TRIES = 8;

function farFrom(a: Cell, b: Cell, distance: number): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy >= distance * distance;
}

const clearOfStartAndGoal = (map: WorldMap) => (h: Cell) =>
  farFrom(h, map.start, CLEAR_OF_BITERS) && farFrom(h, map.goal, CLEAR_OF_BITERS);

/** Where a biter lives without a den of its own kind: any home far from the start and the goal. */
export function elsewhere(map: WorldMap): readonly Cell[] {
  return map.homes.filter(clearOfStartAndGoal(map));
}

/** The homes a kind may live at, in the map's order. */
export function homesOf(map: WorldMap, kind: Organism): readonly Cell[] {
  const own = map.homes.filter((h) => h.kind === HOMES[kind.role]);
  if ((kind.onTouch?.damage ?? 0) > 0) return own.filter(clearOfStartAndGoal(map));
  return own.length > 0 || !kind.attack ? own : elsewhere(map);
}

/** A clear place at a home, or null when it is too narrow there. */
export function placeAt(
  map: WorldMap,
  rng: Rng,
  home: Cell,
  kind: Organism,
): { x: number; y: number } | null {
  const { radius } = kind;
  const x = home.x + 0.5;
  const y = home.y + 0.5;
  for (let i = 0; i < TRIES && !kind.attack; i++) {
    const angle = rng.range(0, TAU);
    const far = rng.range(0, SPREAD);
    const place = { x: x + dcos(angle) * far, y: y + dsin(angle) * far };
    if (fitsAt(map, place.x, place.y, radius) && sees(map, x, y, place.x, place.y)) return place;
  }
  // A move of nothing pushes it clear of the rock beside it, where there is room.
  const pushed = { x, y, vx: 0, vy: 0, radius };
  moveCircle(map, pushed);
  return fitsAt(map, pushed.x, pushed.y, radius) ? { x: pushed.x, y: pushed.y } : null;
}

/** Throws on a population the content does not have. A pool without a fitting home does without. */
export function populate(
  map: WorldMap,
  biome: Biome,
  kinds: ReadonlyMap<string, Organism>,
  rng: Rng,
): Dweller[] {
  const out: Dweller[] = [];
  for (const { organism, min, max } of biome.populations) {
    const kind = kinds.get(organism);
    if (!kind) throw new RangeError(`createWorld: no organism "${organism}" in the content`);
    if (kind.appearsWhen) continue;
    // Its own fork: a population more or larger does not move the others.
    const own = rng.fork(organism);
    const count = own.int(min, max);
    const homes = own.shuffle(homesOf(map, kind));
    // Round the homes in turn; a round that places nobody is the last.
    for (let placed = 0, i = 0, missed = 0; placed < count && missed < homes.length; i++) {
      const place = placeAt(map, own, homes[i % homes.length] as Cell, kind);
      if (!place) {
        missed++;
        continue;
      }
      missed = 0;
      placed++;
      const dweller = createDweller(out.length, kind, place.x, place.y);
      dweller.heading = own.range(0, TAU);
      dweller.facing = dweller.heading;
      out.push(dweller);
    }
  }
  return out;
}
