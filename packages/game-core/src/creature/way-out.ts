// Where a larger body still has a way to the goal (docs/systems/creature.md#growth): worked out with the world, only
// looked up in the step.
import type { Body } from '@eb/shared/schemas';
import { PER_CELL, type Reach, reachFrom } from '@eb/worldgen';
import { fitsAt } from '../move/circle';
import type { WorldMap } from '../world';

/** By map and radius: a map never changes, and many runs share one. */
const known = new WeakMap<WorldMap, Map<number, Reach>>();

/** For each size the body may grow to, everywhere the goal is reached from: a way there is a way back. */
export function waysOut(map: WorldMap, body: Body): readonly Reach[] {
  const ofMap = known.get(map) ?? new Map<number, Reach>();
  known.set(map, ofMap);
  return body.radius.slice(1).map((radius) => {
    const reach = ofMap.get(radius) ?? reachFrom(map, map.goal, radius);
    ofMap.set(radius, reach);
    return reach;
  });
}

/**
 * Does a body as wide as `way` fit with its centre at (x, y), and get to the goal from there? It must get to one of the
 * four points round it, along x and then y or the other way about: between two points the distance to a rock square only
 * rises or only falls, so where both ends are clear all between is. It may refuse a place with a way, never the reverse.
 */
export function hasWayOut(map: WorldMap, way: Reach, x: number, y: number): boolean {
  const { radius } = way;
  if (!fitsAt(map, x, y, radius)) return false;
  const left = Math.floor(x * PER_CELL);
  const top = Math.floor(y * PER_CELL);
  for (let py = top; py <= top + 1; py++)
    for (let px = left; px <= left + 1; px++)
      if (way.at(px, py) && (fitsAt(map, px / PER_CELL, y, radius) || fitsAt(map, x, py / PER_CELL, radius)))
        return true;
  return false;
}
