// What a map from a seed must hold before anyone swims in it (docs/game/06-generation.md#fairness).
import { MODULE_SIZE } from '@eb/shared/schemas';
import { moduleAt, type PoolMap } from './map';
import { reachFrom } from './reach';

/** Food at hand: at least this many nutrient and algae spots within this distance (u) of the start. */
export const FOOD_AT_HAND = { spots: 6, within: 10 } as const;

/** Do two places of a layout touch, at a side or a corner? A place touches itself. */
export function touches(a: { col: number; row: number }, b: { col: number; row: number }): boolean {
  return Math.abs(a.col - b.col) <= 1 && Math.abs(a.row - b.row) <= 1;
}

/** Why a map is unfair to a body with these radii, as sentences; none when it is fair. */
export function poolProblems(map: PoolMap, radii: readonly number[]): string[] {
  if (radii.length === 0) return ['no body radius to check the map for'];
  const problems: string[] = [];
  const { start } = map;
  const startPlace = { col: Math.floor(start.x / MODULE_SIZE), row: Math.floor(start.y / MODULE_SIZE) };
  for (const home of map.homes) {
    if (home.kind === 'organism') continue;
    const module = moduleAt(map, home.x, home.y);
    if (module && touches(module, startPlace))
      problems.push(`a ${home.kind} den at (${home.x}, ${home.y}) is in or next to the start module`);
  }

  // Where a wide body goes, a slimmer one goes too, so the widest answers for every size.
  const widest = Math.max(...radii);
  if (!reachFrom(map, start, widest).stands(map.goal))
    problems.push(`a body of radius ${widest} does not reach the goal`);

  const newborn = reachFrom(map, start, Math.min(...radii));
  const isNear = (s: { x: number; y: number }): boolean => {
    const dx = s.x - start.x;
    const dy = s.y - start.y;
    return dx * dx + dy * dy <= FOOD_AT_HAND.within * FOOD_AT_HAND.within;
  };
  const near = map.spots.filter(
    (s) => (s.kind === 'nutrient' || s.kind === 'algae') && isNear(s) && newborn.covers(s),
  );
  if (near.length < FOOD_AT_HAND.spots)
    problems.push(`${near.length} food spots near the start, not ${FOOD_AT_HAND.spots}`);
  const shut = [...map.spots, ...map.homes].filter((at) => !newborn.covers(at));
  if (shut[0])
    problems.push(`${shut.length} spots and dens are shut off, the first at (${shut[0].x}, ${shut[0].y})`);
  return problems;
}
