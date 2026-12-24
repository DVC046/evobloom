// The pool's food (docs/systems/simulation.md#food): the biome's resource at each spot of the map, eaten in
// bites, grown back in steps. Typed arrays, one index per spot in the map's order, then the places kept for what events bring.
import type { Biome, Resource } from '@eb/shared/schemas';
import { isSolid, moveCircle } from '../move/circle';
import type { World, WorldMap } from '../world';
import { NearGrid } from './grid';

/** In `Food.ready`: it does not grow back. */
export const NEVER = -1;

export interface Food {
  /** All places: the map's spots, then the events'. */
  readonly count: number;
  /** The map's spots: only what lies there grows back. */
  readonly spots: number;
  /** What lies at each place, when anything does. */
  readonly kinds: readonly Resource[];
  /** The centres (u). Whoever moves one fills `grid` again. */
  readonly x: Float64Array;
  readonly y: Float64Array;
  /** Where each grows (u). */
  readonly homeX: Float64Array;
  readonly homeY: Float64Array;
  /** Bites left; 0 is eaten. */
  readonly left: Uint8Array;
  /** The first step it can be bitten (again): after a bite, or once grown back; `NEVER` when it does not. */
  readonly ready: Int32Array;
  readonly grid: NearGrid;
  /** The largest radius among `kinds`: how much farther than its reach an eater looks. */
  readonly largest: number;
}

/**
 * `stock`: what events may bring, a place for each, empty until then. Throws on a spot in rock and on a resource the
 * content has not.
 */
export function createFood(
  map: WorldMap,
  biome: Biome,
  resources: ReadonlyMap<string, Resource>,
  stock: readonly Resource[] = [],
): Food {
  const spots = map.spots.length;
  const count = spots + stock.length;
  const kinds: Resource[] = [];
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const left = new Uint8Array(count);
  map.spots.forEach((spot, i) => {
    const kind = resources.get(biome.spots[spot.kind]);
    if (!kind) throw new RangeError(`createWorld: no resource "${biome.spots[spot.kind]}" in the content`);
    if (isSolid(map, spot.x, spot.y))
      throw new RangeError(`createWorld: the ${spot.kind} spot (${spot.x}, ${spot.y}) is in rock`);
    // A move of nothing pushes what is wider than its cell clear of the rock beside it, where there is room.
    const place = { x: spot.x + 0.5, y: spot.y + 0.5, vx: 0, vy: 0, radius: kind.radius };
    moveCircle(map, place);
    kinds.push(kind);
    x[i] = place.x;
    y[i] = place.y;
    left[i] = kind.bites;
  });
  kinds.push(...stock);
  const grid = new NearGrid(map);
  grid.fill(x, y);
  const largest = kinds.reduce((most, kind) => Math.max(most, kind.radius), 0);
  const home = { homeX: x.slice(), homeY: y.slice() };
  const ready = new Int32Array(count).fill(NEVER, spots);
  return { count, spots, kinds, x, y, ...home, left, ready, grid, largest };
}

/** An event's food comes: whole, at these places, from the index `from`; it can be bitten from the step `ready`. */
export function layOut(
  food: Food,
  from: number,
  places: readonly { readonly x: number; readonly y: number }[],
  ready: number,
): void {
  places.forEach(({ x, y }, k) => {
    const i = from + k;
    food.x[i] = x;
    food.y[i] = y;
    food.homeX[i] = x;
    food.homeY[i] = y;
    food.left[i] = (food.kinds[i] as Resource).bites;
    food.ready[i] = ready;
  });
  food.grid.fill(food.x, food.y);
}

/** What is left of an event's food goes with it. */
export function clearAway(food: Food, from: number, count: number): void {
  food.left.fill(0, from, from + count);
  food.ready.fill(NEVER, from, from + count);
}

/** A bite's part of a whole amount: whole numbers that add up to it over all bites. `bite` counts from 0. */
export function shareOf(amount: number, bite: number, bites: number): number {
  return Math.floor((amount * (bite + 1)) / bites) - Math.floor((amount * bite) / bites);
}

/** Takes one bite of food that has some left and is ready; returns what it gives. */
export function bite(food: Food, i: number, step: number): { energy: number; biomass: number } {
  const kind = food.kinds[i] as Resource;
  const left = food.left[i] as number;
  const taken = kind.bites - left;
  food.left[i] = left - 1;
  if (left > 1) food.ready[i] = step + kind.biteEvery;
  else food.ready[i] = kind.regrow === undefined || i >= food.spots ? NEVER : step + kind.regrow;
  return {
    energy: shareOf(kind.energy, taken, kind.bites),
    biomass: shareOf(kind.biomass, taken, kind.bites),
  };
}

/** Food's line in the spawns: what is due by the next step is whole again at its spot. */
export function regrow({ food, step }: World): void {
  let moved = false;
  for (let i = 0; i < food.spots; i++) {
    const ready = food.ready[i] as number;
    if (food.left[i] !== 0 || ready === NEVER || ready > step + 1) continue;
    food.left[i] = (food.kinds[i] as Resource).bites;
    const x = food.homeX[i] as number;
    const y = food.homeY[i] as number;
    if (food.x[i] === x && food.y[i] === y) continue;
    food.x[i] = x;
    food.y[i] = y;
    moved = true;
  }
  if (moved) food.grid.fill(food.x, food.y);
}
