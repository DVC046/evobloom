// `burst_charge` (docs/systems/creature.md#synergies): a burst leaves a charge in the water, which goes off on the first
// organism that hunts the creature and comes into it.
import { hurt, PLAYER } from '../damage';
import { emit } from '../events';
import { sees } from '../organisms/sight';
import type { World } from '../world';

export interface Charge {
  readonly x: number;
  readonly y: number;
  /** The first step it is gone. */
  readonly until: number;
}

/** At the start of a burst, where the creature is. */
export function leaveCharge(world: World): void {
  const { creature: c, step } = world;
  const charge = c.burstCharge;
  if (!charge) return;
  const { id, radius, steps } = charge;
  c.charges.push({ x: c.x, y: c.y, until: step + steps });
  emit(world, { type: 'charge_left', x: c.x, y: c.y, id, radius, steps });
}

/** The charges' line in the effects: each hurts one follower and is gone, or fades. */
export function discharge(world: World): void {
  const { creature: c, step, map, organisms } = world;
  const charge = c.burstCharge;
  if (!charge || c.charges.length === 0) return;
  const { id, radius, damage } = charge;
  c.charges = c.charges.filter(({ x, y, until }) => {
    if (step >= until) return false;
    const follower = organisms.find((o) => {
      if (o.health <= 0 || o.prey !== PLAYER) return false;
      const dx = o.x - x;
      const dy = o.y - y;
      const reach = radius + o.radius;
      return dx * dx + dy * dy <= reach * reach && sees(map, x, y, o.x, o.y);
    });
    if (!follower) return true;
    emit(world, { type: 'charge_fired', x, y, id, radius, who: follower.who });
    hurt(world, follower, { damage, by: PLAYER, id, x, y, warned: step });
    return false;
  });
}
