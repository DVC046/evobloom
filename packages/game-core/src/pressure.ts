// The pool's pressure over a run (docs/game/05-ecosystem.md#pressure): a number from 0 to 1 that rises with the
// steps from the biome's `pressure`. It sets how many hunters the pool keeps and how soon an event may come back.
import type { Organism } from '@eb/shared/schemas';
import type { World } from './world';

/** 0 before the pressure starts, 1 from its full step on, linear between. */
export function pressureAt(world: World): number {
  const { from, full } = world.content.biome.pressure;
  if (world.step <= from) return 0;
  if (world.step >= full) return 1;
  return (world.step - from) / (full - from);
}

/** How many of a kind the pool keeps now: `min` at no pressure, `max` at full. */
export function targetOf(world: World, min: number, max: number, kind: Organism): number {
  if (!kind.attack) return min;
  return min + Math.round((max - min) * pressureAt(world));
}

/** Steps until an event may come again, shortened by the pressure. */
export function cooldownOf(world: World, cooldown: number): number {
  const scale = 1 - (1 - world.content.biome.pressure.cooldown) * pressureAt(world);
  return Math.round(cooldown * scale);
}
