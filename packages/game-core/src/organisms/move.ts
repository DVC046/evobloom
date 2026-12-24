// The organisms' system in the step (docs/systems/ecosystem.md#moving): each goes toward what its behaviour
// wants, a circle against the rock like the creature, or takes the next step of its attack.
import { datan2, PI, wrapAngle } from '@eb/shared';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { isAttacking, stepAttack } from '../attack/attack';
import { isStunned } from '../damage';
import { moveCircle, steer } from '../move/circle';
import { stream, type World } from '../world';
import { type Dweller, inRange, isBiter, livingAt, NOBODY } from './organism';
import { type Cloud, cloudsOf, isBursting, slowIn, stepSpores } from './spores';

/** Steps from rest to top speed. */
const ACCEL_STEPS = 20;
/** Slower than this (u per second) it keeps looking where it looked. */
const FACING_SPEED = 0.05;
/** Under this share of the speed it wants, rock holds it up. */
const HELD_UP = 0.5;
/** Steps of getting nowhere before it tries another way, how long it does, and how long nothing draws it after. */
const STALL_STEPS = 30;
const DETOUR_STEPS = 60;
const IGNORE_STEPS = 240;

/** Counts the steps it got nowhere though it wanted to; at `STALL_STEPS` it turns back, more or less, and swims on. */
function noticeStall(world: World, d: Dweller, moved: number, share: number): void {
  const wanted = Math.sqrt(d.wantX * d.wantX + d.wantY * d.wantY) * share;
  if (wanted === 0 || moved >= (wanted / STEPS_PER_SECOND) * HELD_UP) {
    d.stalled = 0;
    return;
  }
  d.stalled++;
  if (d.stalled < STALL_STEPS) return;
  d.stalled = 0;
  const back = datan2(-d.wantY, -d.wantX);
  d.heading = wrapAngle(back + stream(world, `organism:${d.who}`).range(-PI / 2, PI / 2));
  d.pace = wanted;
  d.detourUntil = world.step + DETOUR_STEPS;
  d.turnAt = d.detourUntil;
  d.ignoreUntil = world.step + IGNORE_STEPS;
  d.prey = NOBODY;
}

/** `share`: of the speed it wants, what a cloud leaves it. */
function swimOn(world: World, d: Dweller, share: number): void {
  const { x, y } = d;
  steer(d, d.wantX * share, d.wantY * share, d.kind.speed / ACCEL_STEPS);
  moveCircle(world.map, d);
  // The edge of its range is as hard as rock.
  if (!inRange(d, d.x, d.y)) {
    d.x = x;
    d.y = y;
    d.vx = 0;
    d.vy = 0;
  }
  if (d.vx * d.vx + d.vy * d.vy > FACING_SPEED * FACING_SPEED) d.facing = datan2(d.vy, d.vx);
  const dx = d.x - x;
  const dy = d.y - y;
  noticeStall(world, d, Math.sqrt(dx * dx + dy * dy), share);
}

export function moveOrganisms(world: World): void {
  const clouds: readonly Cloud[] = cloudsOf(world);
  for (const d of world.organisms) {
    if (d.health <= 0) continue;
    const biter = isBiter(d);
    stepSpores(world, d);
    if (isStunned(world, d) || isBursting(d)) {
      d.vx = 0;
      d.vy = 0;
    } else if (!biter || !isAttacking(d))
      swimOn(world, d, clouds.length === 0 ? 1 : slowIn(clouds, d.x, d.y, d.radius));
    if (biter) stepAttack(world, d, livingAt(world, d.prey));
  }
}
