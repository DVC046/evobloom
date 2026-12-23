// `magnet` (docs/systems/creature.md#the-magnet): food near the creature drifts to it.
import type { Resource } from '@eb/shared/schemas';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { mayEat } from '../feed';
import { type Mover, moveCircle } from '../move/circle';
import { inRange } from '../organisms/organism';
import { sees } from '../organisms/sight';
import type { World } from '../world';

const found: number[] = [];

/**
 * Where a round thing at a place drifts in this step; null when it stays: out of the magnet, in the creature's
 * reach already, or behind rock.
 */
function drift(world: World, x: number, y: number, radius: number): Mover | null {
  const { creature: c, map } = world;
  if (!c.magnet) return null;
  const dx = c.x - x;
  const dy = c.y - y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const gap = distance - c.radius - radius;
  if (gap > c.magnet.radius || gap <= c.feedRadius || !sees(map, x, y, c.x, c.y)) return null;
  const speed = Math.min(c.magnet.pull, distance * STEPS_PER_SECOND) / distance;
  const mover = { x, y, vx: dx * speed, vy: dy * speed, radius };
  moveCircle(map, mover);
  return mover;
}

/** The magnet's line in the effects: the pool's food, and organisms that are food and no hunters' game. */
export function attract(world: World): void {
  const { creature: c, food } = world;
  if (!c.magnet || c.health <= 0) return;
  let moved = false;
  for (const i of food.grid.near(c.x, c.y, c.radius + c.magnet.radius + food.largest, found)) {
    const kind = food.kinds[i] as Resource;
    if (food.left[i] === 0 || !mayEat(c, kind)) continue;
    const to = drift(world, food.x[i] as number, food.y[i] as number, kind.radius);
    if (!to) continue;
    food.x[i] = to.x;
    food.y[i] = to.y;
    moved = true;
  }
  if (moved) food.grid.fill(food.x, food.y);

  for (const o of world.organisms) {
    if (o.health <= 0 || o.food === 'organism' || !mayEat(c, o)) continue;
    const to = drift(world, o.x, o.y, o.radius);
    if (!to || !inRange(o, to.x, to.y)) continue;
    o.x = to.x;
    o.y = to.y;
  }
}
