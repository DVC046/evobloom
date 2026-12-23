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

/** From a body's place in u to a cell; throws when it cannot get there. */
export function wayTo(map: PoolMap, body: { x: number; y: number; radius: number }, to: Cell): Way {
  const at = { x: Math.floor(body.x), y: Math.floor(body.y) };
  for (const radius of [body.radius + ROOM, body.radius]) {
    const cells = shortest(map, at, to, radius);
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
