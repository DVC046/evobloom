// `regen` (docs/systems/creature.md#regeneration): health comes back once the creature has been unharmed a while.
import { emit } from '../events';
import type { World } from '../world';

/** Every `every` steps from `after` steps since the last hit, `amount` health, never past the most. */
export function regenerate(world: World): void {
  const { creature: c, step } = world;
  const { regen } = c;
  if (!regen || c.health <= 0 || c.health >= c.maxHealth) return;
  // A hit sets `safeUntil` to the step after it and its mercy: the step of the last hit follows from it.
  const unharmed = step - (c.safeUntil - 1 - c.mercy);
  if (unharmed < regen.after || (unharmed - regen.after) % regen.every !== 0) return;
  const amount = Math.min(regen.amount, c.maxHealth - c.health);
  c.health += amount;
  emit(world, { type: 'healed', x: c.x, y: c.y, amount, left: c.health });
}
