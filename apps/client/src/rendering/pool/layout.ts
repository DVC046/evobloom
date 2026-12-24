// Where the pool kit's pieces stand on a map, as plain data: which look, where, turned how. The same map
// always looks the same. Decoration never says anything about the rules: the cells alone do.
import { cellIndex, Rng, TAU } from '@eb/shared';
import { CELL, isRock, type PoolMap } from '@eb/worldgen';

/** A piece on the floor: its middle in u (z is the map's y), its turn, and which of its looks (0 to 1). */
export interface Placed {
  x: number;
  z: number;
  turn: number;
  look: number;
}

/** A slab of plain rock beyond the drawn blocks. */
export interface Slab {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface PoolLayout {
  silt: Placed[];
  /** One on every shallow cell, never turned: their ripples run on from cell to cell. */
  shoals: Placed[];
  rock: Placed[];
  fronds: Placed[];
  vents: Placed[];
  slabs: Slab[];
}

/** The side of a silt tile, in cells (the asset `silt_floor`). */
export const TILE = 4;
/** Rows of rock blocks drawn round the map, and how far the plain rock goes on behind them. */
export const RIM = 4;
export const BEYOND = 40;
/** The share of open cells beside a rock that hold a frond. */
const FROND_SHARE = 0.22;
/** The share of open corners between rocks that hold a bubble vent instead. */
const VENT_SHARE = 0.2;

export function poolLayout(map: PoolMap): PoolLayout {
  const { width, height } = map;
  const rng = new Rng('pool').fork('pieces');
  const vent = new Rng('pool').fork('vents');
  const quarter = () => (rng.int(0, 3) * TAU) / 4;

  const silt: Placed[] = [];
  for (let y = 0; y < height; y += TILE)
    for (let x = 0; x < width; x += TILE) {
      const seen = Array.from({ length: TILE * TILE }, (_, i) => i).some(
        (i) => !isRock(map, x + (i % TILE), y + Math.floor(i / TILE)),
      );
      const at = { x: x + TILE / 2, z: y + TILE / 2, turn: quarter(), look: rng.next() };
      if (seen) silt.push(at);
    }

  // What the map marks stays clear: food, homes, the start and the node.
  const marked = new Set(
    [...map.spots, ...map.homes, map.start, map.goal].map((c) => cellIndex(map, c.x, c.y)),
  );
  const rock: Placed[] = [];
  const shoals: Placed[] = [];
  const fronds: Placed[] = [];
  const vents: Placed[] = [];
  for (let y = -RIM; y < height + RIM; y++)
    for (let x = -RIM; x < width + RIM; x++) {
      const at = { x: x + 0.5, z: y + 0.5, turn: quarter(), look: rng.next() };
      const grows = rng.chance(FROND_SHARE);
      if (isRock(map, x, y)) {
        rock.push(at);
        continue;
      }
      if (map.cells[cellIndex(map, x, y)] === CELL.shallow) {
        shoals.push({ ...at, turn: 0 });
        continue;
      }
      if (marked.has(cellIndex(map, x, y))) continue;
      const beside = isRock(map, x - 1, y) || isRock(map, x + 1, y);
      const behind = isRock(map, x, y - 1);
      // Tucked into a corner, where nobody has to swim round it.
      if (beside && behind && vent.chance(VENT_SHARE)) vents.push(at);
      else if (grows && (beside || behind)) fronds.push({ ...at, turn: rng.next() * TAU });
    }

  const w = width + 2 * RIM;
  const h = height + 2 * RIM;
  const slabs: Slab[] = [
    { x: width / 2, z: -RIM - BEYOND / 2, width: w + 2 * BEYOND, depth: BEYOND },
    { x: width / 2, z: height + RIM + BEYOND / 2, width: w + 2 * BEYOND, depth: BEYOND },
    { x: -RIM - BEYOND / 2, z: height / 2, width: BEYOND, depth: h },
    { x: width + RIM + BEYOND / 2, z: height / 2, width: BEYOND, depth: h },
  ];
  return { silt, shoals, rock, fronds, vents, slabs };
}

/** The pieces drawn: those within `reach` of a middle. */
export interface Patch {
  x: number;
  z: number;
  reach: number;
}

/** Beyond the floor in view (u): the tops of blocks, and what throws its shadow into the picture. */
const MARGIN = 3;
/** The view moves so far (u) before the patch follows, so it is filled a few times a second at most. */
const SLACK = 2;

/** The patch for a view: the one it had while that still covers it, else a new one round it. */
export function patchFor(had: Patch | null, view: Patch): Patch {
  const reach = view.reach + MARGIN + SLACK;
  if (had && had.reach === reach && Math.hypot(view.x - had.x, view.z - had.z) <= SLACK) return had;
  return { x: view.x, z: view.z, reach };
}

export function within(pieces: readonly Placed[], { x, z, reach }: Patch): Placed[] {
  return pieces.filter((p) => (p.x - x) ** 2 + (p.z - z) ** 2 <= reach * reach);
}

/** Splits pieces among `count` looks. */
export function byLook(pieces: readonly Placed[], count: number): Placed[][] {
  const out: Placed[][] = Array.from({ length: count }, () => []);
  for (const p of pieces) out[Math.min(count - 1, Math.floor(p.look * count))]?.push(p);
  return out;
}
