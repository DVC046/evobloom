// Growth (docs/systems/creature.md#growth): biomass takes the creature through its body's size classes.
import { emit } from '../events';
import type { World } from '../world';
import { setSizeClass } from './creature';
import { hasWayOut } from './way-out';

/**
 * The creature's growth in the step: one size class at most, and only where the larger body lies clear of
 * rock and has a way to the goal. Refused, it stays as it is and tries again the next step.
 */
export function grow(world: World): void {
  const { creature: c, body } = world;
  const next = c.sizeClass - body.sizeClass + 1;
  const at = body.growAt[next - 1];
  const way = world.waysOut[next - 1];
  if (at === undefined || way === undefined || c.biomass < at) return;
  if (!hasWayOut(world.map, way, c.x, c.y)) return;
  setSizeClass(c, body, c.sizeClass + 1);
  emit(world, { type: 'grew', x: c.x, y: c.y, sizeClass: c.sizeClass });
}
