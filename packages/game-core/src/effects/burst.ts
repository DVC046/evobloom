// `burst_on_turn` (docs/systems/creature.md#the-burst): a sharp turn throws the creature the new way, faster than its top
// speed for a while.
import { clamp, datan2, PI, wrapAngle } from '@eb/shared';
import type { World } from '../world';
import { leaveCharge } from './charge';

/** How fast the remembered direction follows the wanted one (radians a step): a turn spread over a few steps counts. */
const FOLLOW = PI / 120;
/** A turn this little short of the angle (radians) still is one: directions are whole numbers of the stick. */
const SLACK = PI / 180;
/** Under this share of its top speed it does not turn, it sets off. */
const SETTING_OFF = 0.25;

/** Starts a burst when the wanted move is a sharp turn; returns the top speed of this step (u per second). */
export function burstSpeed(world: World, move: { readonly x: number; readonly y: number }): number {
  const { creature: c, step } = world;
  const { burst } = c;
  if (!burst) {
    c.heading = c.facing;
    return c.speed;
  }
  if (move.x !== 0 || move.y !== 0) {
    const want = datan2(move.y, move.x);
    const slow = c.speed * SETTING_OFF;
    const turn = wrapAngle(want - c.heading);
    if (c.vx * c.vx + c.vy * c.vy < slow * slow) c.heading = want;
    else if (Math.abs(turn) + SLACK < (burst.angle * PI) / 180)
      c.heading = wrapAngle(c.heading + clamp(turn, -FOLLOW, FOLLOW));
    else {
      c.heading = want;
      if (step >= c.burstReady) {
        c.burstUntil = step + burst.steps;
        c.burstReady = step + burst.cooldown;
        leaveCharge(world);
        // At once: steering there would take longer than the burst lasts.
        c.vx = move.x * c.speed * burst.boost;
        c.vy = move.y * c.speed * burst.boost;
      }
    }
  }
  return step < c.burstUntil ? c.speed * burst.boost : c.speed;
}
