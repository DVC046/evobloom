// The way across a pool (docs/systems/ecosystem.md#events): how many cells it is from each cell to one place, for
// something round, so that who follows it only looks at the cells beside it.
import type { Cell } from '@eb/shared';
import { fitsAt } from '../move/circle';
import type { WorldMap } from '../world';
import type { Dweller } from './organism';
import { sees } from './sight';

export interface Way {
  readonly to: Cell;
  /** Row-major, cells to `to`; -1 where there is no way. */
  readonly steps: Int32Array;
}

/** By map and radius, where its centre can be on a cell's centre: a map never changes. */
const known = new WeakMap<WorldMap, Map<number, Uint8Array>>();

function standing(map: WorldMap, radius: number): Uint8Array {
  const ofMap = known.get(map) ?? new Map<number, Uint8Array>();
  known.set(map, ofMap);
  let stands = ofMap.get(radius);
  if (!stands) {
    stands = Uint8Array.from({ length: map.width * map.height }, (_, i) =>
      fitsAt(map, (i % map.width) + 0.5, Math.floor(i / map.width) + 0.5, radius) ? 1 : 0,
    );
    ofMap.set(radius, stands);
  }
  return stands;
}

/** From everywhere to a cell, over the centres of cells side by side: clear at both, it is clear between. */
export function wayTo(map: WorldMap, to: Cell, radius: number): Way {
  const { width, height } = map;
  const stands = standing(map, radius);
  const steps = new Int32Array(width * height).fill(-1);
  const queue: number[] = [];
  const visit = (x: number, y: number, step: number) => {
    const i = y * width + x;
    if (x < 0 || y < 0 || x >= width || y >= height || !stands[i] || steps[i] !== -1) return;
    steps[i] = step;
    queue.push(i);
  };
  visit(to.x, to.y, 0);
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k] as number;
    const x = i % width;
    const y = Math.floor(i / width);
    const next = (steps[i] as number) + 1;
    visit(x + 1, y, next);
    visit(x - 1, y, next);
    visit(x, y + 1, next);
    visit(x, y - 1, next);
  }
  return { to, steps };
}

/** The cell beside an organism (or its own) that is nearest the end of its way, and how far that still is; null off it. */
export function nextOn(map: WorldMap, way: Way, d: Dweller): (Cell & { readonly left: number }) | null {
  const cx = Math.floor(d.x);
  const cy = Math.floor(d.y);
  let best: (Cell & { readonly left: number }) | null = null;
  for (let y = Math.max(0, cy - 1); y <= Math.min(map.height - 1, cy + 1); y++) {
    for (let x = Math.max(0, cx - 1); x <= Math.min(map.width - 1, cx + 1); x++) {
      const left = way.steps[y * map.width + x] as number;
      if (left === -1 || (best && left >= best.left) || !sees(map, d.x, d.y, x + 0.5, y + 0.5)) continue;
      best = { x, y, left };
    }
  }
  return best;
}
