// The effects' line of the step (docs/systems/creature.md): what the mutations do to the creature and the pool,
// after the contacts and before the growth.
import type { World } from '../world';
import { conceal } from './camouflage';
import { attract } from './magnet';
import { pulse } from './pulse';
import { regenerate } from './regen';

export function playEffects(world: World): void {
  attract(world);
  pulse(world);
  regenerate(world);
  conceal(world);
}
