// Where a round body can go (docs/systems/worldgen.md#reachability). Its centre moves over points a
// quarter of a cell apart, so a body as wide as a two-cell tunnel fits along the middle. Never too generous: rock squares have whole coordinates, so the distance to one only rises or only falls
// between two neighbouring points, and a step whose ends are clear is clear all along.
import type { Cell } from '@eb/shared';
import { isRock, type PoolMap } from './map';

/** Points to a cell's side; even, so that a cell's centre is a point. */
const PER_CELL = 4;
const MIDDLE = PER_CELL / 2;

export interface Reach {
  readonly radius: number;
  /** Can the body's centre stand on the centre of this cell? */
  stands(cell: Cell): boolean;
  /** Can the body lie over the centre of this cell, so that it takes what is there? */
  covers(cell: Cell): boolean;
}

/** Everywhere a body of `radius` (u) gets from the centre of `from`. Nowhere, if it does not fit there. */
export function reachFrom(map: PoolMap, from: Cell, radius: number): Reach {
  const width = map.width * PER_CELL + 1;
  const height = map.height * PER_CELL + 1;
  const seen = new Uint8Array(width * height);

  const fits = (px: number, py: number): boolean => {
    const x = px / PER_CELL;
    const y = py / PER_CELL;
    for (let cy = Math.floor(y - radius); cy < y + radius; cy++) {
      for (let cx = Math.floor(x - radius); cx < x + radius; cx++) {
        const dx = Math.max(cx - x, 0, x - cx - 1);
        const dy = Math.max(cy - y, 0, y - cy - 1);
        if (dx * dx + dy * dy < radius * radius && isRock(map, cx, cy)) return false;
      }
    }
    return true;
  };
  const queue: number[] = [];
  const visit = (px: number, py: number): void => {
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    const i = py * width + px;
    if (seen[i] || !fits(px, py)) return;
    seen[i] = 1;
    queue.push(i);
  };

  visit(from.x * PER_CELL + MIDDLE, from.y * PER_CELL + MIDDLE);
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const px = i % width;
    const py = Math.floor(i / width);
    visit(px, py - 1);
    visit(px + 1, py);
    visit(px, py + 1);
    visit(px - 1, py);
  }

  const reached = (px: number, py: number): boolean =>
    px >= 0 && py >= 0 && px < width && py < height && seen[py * width + px] === 1;
  return {
    radius,
    stands: ({ x, y }) => reached(x * PER_CELL + MIDDLE, y * PER_CELL + MIDDLE),
    covers: ({ x, y }) => {
      const mx = x * PER_CELL + MIDDLE;
      const my = y * PER_CELL + MIDDLE;
      const r = radius * PER_CELL;
      const n = Math.floor(r);
      for (let dy = -n; dy <= n; dy++)
        for (let dx = -n; dx <= n; dx++)
          if (dx * dx + dy * dy <= r * r && reached(mx + dx, my + dy)) return true;
      return false;
    },
  };
}
