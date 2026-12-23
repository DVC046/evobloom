// `camouflage` (docs/systems/creature.md#camouflage): hunters notice the creature from nearer, nearer still while it
// keeps still, and from as far as ever for a while after it fed.
import type { World } from '../world';

/** Under this share of its top speed it counts as still. */
export const STILL = 0.1;

/** Sets `detection` for the hunts of the next step, after the contacts: a meal of this step reveals it. */
export function conceal(world: World): void {
  const { creature: c, step } = world;
  const skin = c.camouflage;
  if (!skin) {
    c.detection = c.noticedAt;
    return;
  }
  const fed = world.events.some((e) => e.type === 'fed' || (e.type === 'eaten' && e.by === c.who));
  if (fed) c.revealUntil = step + skin.revealOnFeed;
  const slow = c.speed * STILL;
  const still = c.vx * c.vx + c.vy * c.vy < slow * slow;
  const share = step < c.revealUntil ? 1 : still ? skin.still : skin.detection;
  c.detection = c.noticedAt * share;
}
