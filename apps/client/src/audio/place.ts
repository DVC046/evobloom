// How a sound is heard from its place in the pool (docs/systems/audio.md#places): which side, and how loud. Numbers only.
import { clamp } from '@eb/shared';

/** As loud as it gets up to here (u): about what the upright phone shows to each side. */
const NEAR = 4;
/** Not heard from here on (u). */
const FAR = 14;
/** So far to a side (u) is all the way to it. */
const SIDE = 6;
/** Never in one ear alone. */
const MOST = 0.8;
/** What concerns the whole pool is never softer than this. */
const FLOOR = 0.5;

export interface Heard {
  /** -1 (left) to 1 (right). */
  readonly pan: number;
  readonly gain: number;
}

/** What is `dx`, `dy` u from the creature. `poolWide`: heard however far it is (an event of the pool). */
export function heardFrom(dx: number, dy: number, poolWide: boolean): Heard {
  const near = clamp((FAR - Math.hypot(dx, dy)) / (FAR - NEAR), 0, 1);
  return { pan: MOST * clamp(dx / SIDE, -1, 1), gain: poolWide ? Math.max(near, FLOOR) : near };
}
