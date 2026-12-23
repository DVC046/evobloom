// `pulse` (docs/systems/creature.md#the-pulse): on a rhythm the creature charges, then stuns all round it and hurts
// the smaller.
import type { FoodTag } from '@eb/shared/schemas';
import { hurt, PLAYER, stun } from '../damage';
import { emit } from '../events';
import { sees } from '../organisms/sight';
import type { World } from '../world';

/** Did the creature finish food of this tag in this step? */
function ateWhole({ events, creature }: World, tag: FoodTag): boolean {
  return events.some(
    (e) =>
      (e.type === 'fed' && e.tag === tag && e.left === 0) ||
      (e.type === 'eaten' && e.tag === tag && e.by === creature.who),
  );
}

/** Charges and fires; the first pulse goes off `every` steps after the mutation is grown. */
export function pulse(world: World): void {
  const { creature: c, step, map } = world;
  const p = c.pulse;
  if (!p || c.health <= 0) return;
  if (c.pulseAt === 0) c.pulseAt = step + p.every;
  if (c.pulseFood && ateWhole(world, c.pulseFood)) c.pulseAt = Math.min(c.pulseAt, step + p.charge);
  const radius = c.radius + p.radius;
  if (step === c.pulseAt - p.charge)
    emit(world, { type: 'pulse_charging', x: c.x, y: c.y, id: p.id, radius, steps: p.charge });
  if (step < c.pulseAt) return;

  c.pulseAt = step + p.every;
  let touched = 0;
  for (const o of world.organisms) {
    if (o.health <= 0) continue;
    const dx = o.x - c.x;
    const dy = o.y - c.y;
    const reach = radius + o.radius;
    if (dx * dx + dy * dy > reach * reach || !sees(map, c.x, c.y, o.x, o.y)) continue;
    touched += 1;
    stun(world, o, p.stun);
    if (o.sizeClass < c.sizeClass)
      hurt(world, o, { damage: p.damage, by: PLAYER, id: p.id, x: c.x, y: c.y, warned: step - p.charge });
  }
  emit(world, { type: 'pulse_fired', x: c.x, y: c.y, id: p.id, radius, touched });
}
