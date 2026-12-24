// The way of a round body through a map, for the GameDriver: the shortest from cell to cell, clear of the
// rocks by half a cell where there is room.
import { type Cell, cellIndex, neighbors } from '@eb/shared';
import { type PoolMap, reachFrom } from '@eb/worldgen';

export interface Way {
  /** In cells. */
  readonly length: number;
  /** The places where it turns, and its end: the middles of their cells, in u. */
  readonly turns: Cell[];
}

const ROOM = 0.5;
/** How many cells away a way may start from a body that its own cell has no room for. */
const RINGS = 2;

/** From a body's place in u to a cell; throws when it cannot get there (`hasWay` asks first). */
export function wayTo(map: PoolMap, body: { x: number; y: number; radius: number }, to: Cell): Way {
  const at = { x: Math.floor(body.x), y: Math.floor(body.y) };
  // A body by a rock may be where its cell's middle has no room for it: then it starts from the nearest cell
  // round it that has. A grown one may need the second ring: the game lets it grow wherever it can get out at all
  // (creature/way-out.ts), between the middles too.
  const middle = (c: Cell) => Math.hypot(c.x + 0.5 - body.x, c.y + 0.5 - body.y);
  const starts = [at, ...around(map, at).sort((a, b) => middle(a) - middle(b))];
  for (const radius of [body.radius + ROOM, body.radius]) {
    const cells = starts.reduce<Cell[] | null>((way, from) => way ?? shortest(map, from, to, radius), null);
    if (!cells) continue;
    const turns = cells.filter((c, i) => {
      const [before, after] = [cells[i - 1], cells[i + 1]];
      return !before || !after || after.x - c.x !== c.x - before.x || after.y - c.y !== c.y - before.y;
    });
    return { length: cells.length, turns: turns.map((c) => ({ x: c.x + 0.5, y: c.y + 0.5 })) };
  }
  throw new Error(
    `wayTo: no way from (${at.x}, ${at.y}) to (${to.x}, ${to.y}) for a radius of ${body.radius}`,
  );
}

/** The cells of the map within `RINGS` of this one, without it. */
function around(map: PoolMap, at: Cell): Cell[] {
  const cells: Cell[] = [];
  for (let y = Math.max(0, at.y - RINGS); y <= Math.min(map.height - 1, at.y + RINGS); y++)
    for (let x = Math.max(0, at.x - RINGS); x <= Math.min(map.width - 1, at.x + RINGS); x++)
      if (x !== at.x || y !== at.y) cells.push({ x, y });
  return cells;
}

/** Whether `wayTo` finds a way. */
export function hasWay(map: PoolMap, body: { x: number; y: number; radius: number }, to: Cell): boolean {
  try {
    wayTo(map, body, to);
    return true;
  } catch {
    return false;
  }
}

/** Every cell of the way, both ends included; null when there is none for that radius. */
function shortest(map: PoolMap, from: Cell, to: Cell, radius: number): Cell[] | null {
  // Between the middles of two neighbouring cells that hold the body it is clear all along (reach.ts).
  const reach = reachFrom(map, from, radius);
  if (!reach.stands(from) || !reach.stands(to)) return null;
  // Searched from the end, so that each cell knows the next one of the way.
  const next = new Map<number, Cell | null>([[cellIndex(map, to.x, to.y), null]]);
  const queue = [to];
  for (const cell of queue) {
    if (cell.x === from.x && cell.y === from.y) break;
    for (const n of neighbors(map, cell.x, cell.y)) {
      const i = cellIndex(map, n.x, n.y);
      if (next.has(i) || !reach.stands(n)) continue;
      next.set(i, cell);
      queue.push(n);
    }
  }
  const cells: Cell[] = [];
  for (let c: Cell | null | undefined = from; c; c = next.get(cellIndex(map, c.x, c.y))) cells.push(c);
  return cells.at(-1)?.x === to.x && cells.at(-1)?.y === to.y ? cells : null;
}
