// Ways through a map for a scripted player: from where a round body is to every place it can get to. Its centre moves
// over points a quarter of a cell apart, as in worldgen's reach: what the map check calls reachable, a player finds.
import type { Cell } from '@eb/shared';
import { fitsAt } from '../move/circle';
import type { WorldMap } from '../world';

/** Points to a cell's side. */
const PER_CELL = 4;
/** How far apart the looks along a straight line are (u). */
const LOOK = 0.25;
/** How far from a body the start of its ways may be, in points. */
const ROUND = 4;
/** How many points of a way it looks ahead. */
const FAR = 24;

/** Of a vector (u). */
export const lengthOf = (dx: number, dy: number): number => Math.sqrt(dx * dx + dy * dy);

interface Place {
  readonly x: number;
  readonly y: number;
}

/** The points a body of one radius can lie on: of one map and radius, for as many ways as asked. */
export interface Room {
  readonly width: number;
  readonly height: number;
  readonly clear: Uint8Array;
}

export function roomFor(map: WorldMap, radius: number): Room {
  const width = map.width * PER_CELL + 1;
  const height = map.height * PER_CELL + 1;
  const clear = new Uint8Array(width * height);
  for (let i = 0; i < clear.length; i++)
    if (fitsAt(map, (i % width) / PER_CELL, Math.floor(i / width) / PER_CELL, radius)) clear[i] = 1;
  return { width, height, clear };
}

/** Does a body fit all along the straight line? */
function clearLine(map: WorldMap, body: Place & { readonly radius: number }, to: Place): boolean {
  const { x, y, radius } = body;
  const looks = Math.ceil(lengthOf(to.x - x, to.y - y) / LOOK);
  for (let i = 1; i <= looks; i++)
    if (!fitsAt(map, x + ((to.x - x) * i) / looks, y + ((to.y - y) * i) / looks, radius)) return false;
  return true;
}

/** The shortest ways from one place. */
export class Ways {
  private readonly map: WorldMap;
  private readonly room: Room;
  /** Points to swim to each point; −1 where it cannot. */
  private readonly steps: Int32Array;
  private readonly before: Int32Array;

  /** Beside a rock the body may lie between points: its ways start from the clear one nearest to it. */
  constructor(map: WorldMap, room: Room, from: Place) {
    const { width, height, clear } = room;
    this.map = map;
    this.room = room;
    const steps = new Int32Array(width * height).fill(-1);
    const before = new Int32Array(width * height).fill(-1);
    this.steps = steps;
    this.before = before;
    const start = this.nearest(from, ROUND / PER_CELL, (i, off) =>
      clear[i] === 1 ? off : Number.POSITIVE_INFINITY,
    );
    if (start < 0) return;
    const queue = new Int32Array(width * height);
    let end = 1;
    queue[0] = start;
    steps[start] = 0;
    for (let at = 0; at < end; at++) {
      const i = queue[at] as number;
      const x = i % width;
      for (let side = 0; side < 4; side++) {
        if ((side === 1 && x === width - 1) || (side === 3 && x === 0)) continue;
        const n = side === 0 ? i - width : side === 1 ? i + 1 : side === 2 ? i + width : i - 1;
        if (clear[n] !== 1 || steps[n] !== -1) continue;
        steps[n] = (steps[i] as number) + 1;
        before[n] = i;
        queue[end++] = n;
      }
    }
  }

  /** The point within `reach` (u) of a place that costs least, given its index and its distance; −1 when none is finite. */
  private nearest({ x, y }: Place, reach: number, cost: (i: number, off: number) => number): number {
    const { width, height } = this.room;
    let best = -1;
    let least = Number.POSITIVE_INFINITY;
    const right = Math.min(width - 1, Math.floor((x + reach) * PER_CELL));
    const bottom = Math.min(height - 1, Math.floor((y + reach) * PER_CELL));
    for (let py = Math.max(0, Math.ceil((y - reach) * PER_CELL)); py <= bottom; py++)
      for (let px = Math.max(0, Math.ceil((x - reach) * PER_CELL)); px <= right; px++) {
        const off = lengthOf(px / PER_CELL - x, py / PER_CELL - y);
        if (off > reach) continue;
        const found = cost(py * width + px, off);
        if (found >= least) continue;
        least = found;
        best = py * width + px;
      }
    return best;
  }

  /** The point from which a body reaches a place, at most `reach` off (u), and the way there in u; null when none is. */
  near(place: Place, reach: number): { readonly point: number; readonly length: number } | null {
    const { steps } = this;
    const point = this.nearest(place, reach, (i, off) => {
      const n = steps[i] as number;
      return n < 0 ? Number.POSITIVE_INFINITY : n / PER_CELL + off;
    });
    return point < 0 ? null : { point, length: (steps[point] as number) / PER_CELL };
  }

  /** From a body, the farthest of the next places on the way to a point that a straight line leads to (u). */
  toward(point: number, body: Place & { readonly radius: number }): Cell {
    const { width } = this.room;
    const way: number[] = [];
    for (let i = point; i !== -1; i = this.before[i] as number) way.push(i);
    const at = (i: number) => ({ x: (i % width) / PER_CELL, y: Math.floor(i / width) / PER_CELL });
    const next = way.slice(-FAR).map(at);
    return next.find((place) => clearLine(this.map, body, place)) ?? (next.at(-1) as Cell);
  }
}
