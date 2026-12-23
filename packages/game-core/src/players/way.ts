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
/** How many points farther it searches at a time while a place is not reached. */
const FARTHER = 16;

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

/** Rooms already looked at: a map never changes, and many runs share one. */
const rooms = new WeakMap<WorldMap, Map<number, Room>>();

export function roomFor(map: WorldMap, radius: number): Room {
  let ofMap = rooms.get(map);
  if (!ofMap) {
    ofMap = new Map();
    rooms.set(map, ofMap);
  }
  let room = ofMap.get(radius);
  if (!room) {
    room = lookRound(map, radius);
    ofMap.set(radius, room);
  }
  return room;
}

function lookRound(map: WorldMap, radius: number): Room {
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

/** The shortest ways from one place, searched only as far as somebody asks. */
export class Ways {
  private readonly map: WorldMap;
  private readonly room: Room;
  /** Points to swim to each point; −1 where it cannot, or the search has not been. */
  private readonly steps: Int32Array;
  private readonly before: Int32Array;
  /** The points found, nearest first; those before `at` have had their neighbours looked at. */
  private readonly queue: Int32Array;
  private at = 0;
  private end = 0;

  constructor(map: WorldMap, room: Room, from: Place) {
    const { clear } = room;
    this.map = map;
    this.room = room;
    this.steps = new Int32Array(clear.length).fill(-1);
    this.before = new Int32Array(clear.length);
    this.queue = new Int32Array(clear.length);
    this.startFrom(from);
  }

  /**
   * Forgets its ways and starts anew from another place. Beside a rock the body may lie between points: its ways start
   * from the clear one nearest to it.
   */
  startFrom(from: Place): void {
    const { clear } = this.room;
    for (let i = 0; i < this.end; i++) this.steps[this.queue[i] as number] = -1;
    this.at = 0;
    this.end = 0;
    const start = this.nearest(from, ROUND / PER_CELL, (i, off) =>
      clear[i] === 1 ? off : Number.POSITIVE_INFINITY,
    );
    if (start < 0) return;
    this.queue[this.end++] = start;
    this.steps[start] = 0;
    this.before[start] = -1;
  }

  /** Finds every point up to so many points away; false once there are none farther. */
  private search(far: number): boolean {
    const { steps, before, queue } = this;
    const { width, height, clear } = this.room;
    const last = width - 1;
    const below = width * (height - 1);
    let { at, end } = this;
    for (; at < end; at++) {
      const i = queue[at] as number;
      const next = (steps[i] as number) + 1;
      if (next > far) break;
      const x = i % width;
      for (let side = 0; side < 4; side++) {
        if ((side === 0 && i < width) || (side === 2 && i >= below)) continue;
        if ((side === 1 && x === last) || (side === 3 && x === 0)) continue;
        const n = side === 0 ? i - width : side === 1 ? i + 1 : side === 2 ? i + width : i - 1;
        if (clear[n] !== 1 || steps[n] !== -1) continue;
        steps[n] = next;
        before[n] = i;
        queue[end++] = n;
      }
    }
    this.at = at;
    this.end = end;
    return at < end;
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

  /**
   * The point from which a body reaches a place, at most `reach` off (u), and the way there in u; null when none is, or
   * only ways longer than `most`.
   */
  near(
    place: Place,
    reach: number,
    most = Number.POSITIVE_INFINITY,
  ): { readonly point: number; readonly length: number } | null {
    const { steps, queue } = this;
    if (this.end === 0) return null;
    const start = queue[0] as number;
    const { width } = this.room;
    const straight = lengthOf(
      place.x - (start % width) / PER_CELL,
      place.y - Math.floor(start / width) / PER_CELL,
    );
    // A point not found yet is more than `far` away. Whoever is farther than this is no answer.
    const enough = (most + reach) * PER_CELL;
    let far = Math.max(0, Math.ceil((straight - reach) * PER_CELL));
    for (;;) {
      const more = this.search(far);
      let cost = Number.POSITIVE_INFINITY;
      const point = this.nearest(place, reach, (i, off) => {
        const n = steps[i] as number;
        const all = n < 0 ? Number.POSITIVE_INFINITY : n / PER_CELL + off;
        if (all < cost) cost = all;
        return all;
      });
      if (!more || cost * PER_CELL <= far) {
        const length = point < 0 ? 0 : (steps[point] as number) / PER_CELL;
        return point < 0 || length > most ? null : { point, length };
      }
      if (far > enough) return null;
      far = cost === Number.POSITIVE_INFINITY ? far + FARTHER : Math.ceil(cost * PER_CELL);
    }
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
