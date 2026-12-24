// Where an event will happen, chosen when it is warned (docs/systems/ecosystem.md#events). One entry in `PLANS` for
// each kind of effect; null when this pool has no place for it now.
import type { Cell, Rng } from '@eb/shared';
import { type EcoEvent, MODULE_SIZE, type Organism } from '@eb/shared/schemas';
import { CLEAR_OF_BITERS } from '../organisms/populate';
import { OUT_OF_SIGHT } from '../organisms/spawn';
import { type Way, wayTo } from '../organisms/way';
import type { World } from '../world';
import { type Place, SURGE_PLACES, spotsOf } from './state';

export interface Plan extends Place {
  readonly places: readonly Place[];
  readonly way: Way | null;
}

type Effect = EcoEvent['effect'];
type Plans<K extends Effect['kind']> = (
  world: World,
  rng: Rng,
  effect: Extract<Effect, { kind: K }>,
) => Plan | null;

/** Who enters does so with its edge at most this far from the pool's (u), rock included. */
const EDGE = 2.5;

const between = (a: Place, b: Place) => (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
const isFar = (a: Place, b: Place, distance: number) => between(a, b) >= distance * distance;
const middleOf = ({ x, y }: Cell): Place => ({ x: x + 0.5, y: y + 0.5 });

/** Somewhere in a cell of open water, clear of the rock beside it. */
function within(rng: Rng, cell: Cell, radius: number): Place {
  const room = Math.max(0, 0.5 - radius);
  const { x, y } = middleOf(cell);
  return { x: x + rng.range(-room, room), y: y + rng.range(-room, room) };
}

const radiusOf = (world: World, resource: string) => world.content.resources.get(resource)?.radius ?? 0;

/** The way to the start for the smallest body: where it leads from, the player's creature can come. */
const openTo = (world: World) => wayTo(world.map, world.map.start, world.body.radius[0] as number);

/** One module, and its cells the creature can come to, in a drawn order. */
function drawModule(world: World, rng: Rng): { middle: Place; cells: readonly Cell[] } | null {
  const { map } = world;
  const { steps } = openTo(world);
  for (const place of rng.shuffle(map.modules.flatMap((m, i) => (m ? [i] : [])))) {
    const left = (place % map.cols) * MODULE_SIZE;
    const top = Math.floor(place / map.cols) * MODULE_SIZE;
    const cells: Cell[] = [];
    for (let y = top; y < Math.min(map.height, top + MODULE_SIZE); y++)
      for (let x = left; x < Math.min(map.width, left + MODULE_SIZE); x++)
        if (steps[y * map.width + x] !== -1) cells.push({ x, y });
    if (cells.length === 0) continue;
    return { middle: { x: left + MODULE_SIZE / 2, y: top + MODULE_SIZE / 2 }, cells: rng.shuffle(cells) };
  }
  return null;
}

/** All of it scattered over one module. */
const bloom: Plans<'bloom'> = (world, rng, { resource, count }) => {
  const found = drawModule(world, rng);
  if (!found) return null;
  const { cells, middle } = found;
  const radius = radiusOf(world, resource);
  const places = Array.from({ length: count }, (_, i) =>
    within(rng, cells[i % cells.length] as Cell, radius),
  );
  return { ...middle, places, way: null };
};

/** Round every spot of its resource; without one in the pool, round a few places of one module. */
const surge: Plans<'surge'> = (world, rng, { resource, perSpot }) => {
  const { map, creature } = world;
  const spots = spotsOf(map, world.content.biome, resource);
  const roots: readonly Cell[] =
    spots.length > 0 ? spots : (drawModule(world, rng)?.cells.slice(0, SURGE_PLACES) ?? []);
  if (roots.length === 0) return null;
  const { steps } = openTo(world);
  const radius = radiusOf(world, resource);
  const places: Place[] = [];
  for (const root of roots) {
    const beside: Cell[] = [];
    for (let y = root.y - 1; y <= root.y + 1; y++)
      for (let x = root.x - 1; x <= root.x + 1; x++) {
        if (x < 0 || y < 0 || x >= map.width || y >= map.height || (x === root.x && y === root.y)) continue;
        if (steps[y * map.width + x] !== -1) beside.push({ x, y });
      }
    const cells = rng.shuffle(beside);
    for (let i = 0; i < perSpot; i++) places.push(within(rng, cells[i] ?? root, radius));
  }
  // The warning points to the nearest.
  let nearest = middleOf(roots[0] as Cell);
  for (const root of roots)
    if (between(middleOf(root), creature) < between(nearest, creature)) nearest = middleOf(root);
  return { ...nearest, places, way: null };
};

/** In at one edge of the pool, out of sight, and out at the one farthest along the way; both clear of start and goal. */
const migration: Plans<'migration'> = (world, rng, { organism, count }) => {
  const { map, creature } = world;
  const { radius } = world.content.organisms.get(organism) as Organism;
  const reach = radius + EDGE;
  const isEdge = ({ x, y }: Place) =>
    x <= reach || y <= reach || x >= map.width - reach || y >= map.height - reach;
  const isClear = (p: Place) =>
    isFar(p, middleOf(map.start), CLEAR_OF_BITERS) && isFar(p, middleOf(map.goal), CLEAR_OF_BITERS);
  const edges: Cell[] = [];
  for (let y = 0; y < map.height; y++)
    for (let x = 0; x < map.width; x++) {
      const at = middleOf({ x, y });
      if (isEdge(at) && isClear(at)) edges.push({ x, y });
    }
  const unseen = edges.filter((c) => isFar(middleOf(c), creature, OUT_OF_SIGHT));
  for (const from of rng.shuffle(unseen).slice(0, 16)) {
    const { steps } = wayTo(map, from, radius);
    const farOf = (c: Cell) => steps[c.y * map.width + c.x] as number;
    let to = from;
    for (const c of edges) if (farOf(c) > farOf(to)) to = c;
    // In rock, or shut in: nothing crosses from here.
    if (farOf(to) < Math.min(map.width, map.height) / 2) continue;
    // The others come in beside it, where there is room.
    const places: Place[] = [middleOf(from)];
    const beside = unseen
      .filter((c) => farOf(c) > 0)
      .sort((a, b) => farOf(a) - farOf(b) || a.y - b.y || a.x - b.x);
    for (const c of beside) {
      if (places.length === count) break;
      if (places.every((p) => isFar(p, middleOf(c), radius * 2))) places.push(middleOf(c));
    }
    while (places.length < count) places.push(middleOf(from));
    return { ...middleOf(from), places, way: wayTo(map, to, radius) };
  }
  return null;
};

const PLANS: { readonly [K in Effect['kind']]: Plans<K> } = { bloom, surge, migration };

export function planOf(world: World, rng: Rng, { effect }: EcoEvent): Plan | null {
  return (PLANS[effect.kind] as Plans<Effect['kind']>)(world, rng, effect);
}
