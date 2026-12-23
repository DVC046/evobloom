// What an organism does (ADR 0013, docs/systems/ecosystem.md#behaviours): the first behaviour in its data's
// list that applies this step says where it wants to go. One entry in `BEHAVIOURS` for each kind.
import { clamp, dcos, dsin, PI, wrapAngle } from '@eb/shared';
import type { Behaviour, Resource } from '@eb/shared/schemas';
import { isAttacking, startAttack } from '../attack/attack';
import { isStunned, type Living, PLAYER } from '../damage';
import { mayEat } from '../feed';
import { type Dweller, inRange, isBiter, livingAt, NOBODY } from '../organisms/organism';
import { sees } from '../organisms/sight';
import { stream, type World } from '../world';

/** Sets `wantX` and `wantY` and returns true, or returns false: the next in the list is asked. */
type Does<K extends Behaviour['kind']> = (
  world: World,
  d: Dweller,
  data: Extract<Behaviour, { kind: K }>,
) => boolean;

/** The share of its top speed at which an organism wanders. */
const WANDER_PACE = 0.5;
/** The most it turns at once (radians), wandering and drifting. */
const WANDER_TURN = PI / 2;
const DRIFT_TURN = PI / 5;
/** Steps between the turns of what drifts. */
const DRIFT_EVERY = 120;
/** It turns for its den at this share of its territory's radius, and has arrived at the second. */
const STRAYED = 0.8;
const HOME = 0.4;
/** It attacks from this share of its reach: from the whole of it, whoever swims away is never caught. */
const STRIKE = 0.5;
/** A lunge ends at least this far inside the territory (u). */
const LANE_MARGIN = 0.01;

function wantAlong(d: Dweller, angle: number, speed: number): void {
  d.wantX = dcos(angle) * speed;
  d.wantY = dsin(angle) * speed;
}

/** Toward a place at top speed, slower over the last bit so that it does not swing round it. */
function wantTo(d: Dweller, x: number, y: number): void {
  const dx = x - d.x;
  const dy = y - d.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const speed = length === 0 ? 0 : (d.kind.speed * clamp(length / d.radius, 0, 1)) / length;
  d.wantX = dx * speed;
  d.wantY = dy * speed;
}

/** Swims along its heading and turns by up to `most` every `every` steps. */
function roam(world: World, d: Dweller, speed: number, every: number, most: number): true {
  if (world.step >= d.turnAt) {
    d.heading = wrapAngle(d.heading + stream(world, `organism:${d.who}`).range(-most, most));
    d.turnAt = world.step + every;
  }
  wantAlong(d, d.heading, speed);
  return true;
}

/** How far away it notices this prey: the player's creature by its body's detection too. */
function notices(world: World, d: Dweller, prey: Living, radius: number): number {
  const reach = prey.who === PLAYER ? Math.min(radius, world.body.detection) : radius;
  const dx = prey.x - d.x;
  const dy = prey.y - d.y;
  const d2 = dx * dx + dy * dy;
  return d2 <= reach * reach && inRange(d, prey.x, prey.y) ? d2 : Number.POSITIVE_INFINITY;
}

/** May it hunt this one, by diet and size? It never asks about itself: nothing is smaller than itself. */
function isPrey(world: World, d: Dweller, who: number): boolean {
  const eater = { diet: d.kind.diet, sizeClass: d.sizeClass };
  if (who === PLAYER) return mayEat(eater, { food: 'organism', sizeClass: world.creature.sizeClass });
  const other = world.organisms[who];
  return other !== undefined && mayEat(eater, other);
}

/** The nearest prey it notices, with open water between; of two as near, the player's creature, then the lower. */
function nearestPrey(world: World, d: Dweller, radius: number): number {
  let best = Number.POSITIVE_INFINITY;
  let found = NOBODY;
  for (let who = PLAYER; who < world.organisms.length; who++) {
    const prey = livingAt(world, who);
    if (!prey || !isPrey(world, d, who)) continue;
    const d2 = notices(world, d, prey, radius);
    if (d2 >= best || !sees(world.map, d.x, d.y, prey.x, prey.y)) continue;
    best = d2;
    found = who;
  }
  return found;
}

/** Would a lunge at this prey end inside its territory? A circle bulges outward, so the way there does too. */
function laneInRange(d: Dweller, prey: Living, reach: number): boolean {
  const dx = prey.x - d.x;
  const dy = prey.y - d.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length === 0) return inRange(d, d.x, d.y, reach + LANE_MARGIN);
  return inRange(d, d.x + (dx / length) * reach, d.y + (dy / length) * reach, LANE_MARGIN);
}

const hunt: Does<'hunt'> = (world, d, { radius, giveUp }) => {
  const { step, map } = world;
  // At rest after a bite it leaves its prey alone.
  if (!isBiter(d) || d.attack.phase !== 'idle' || step < d.ignoreUntil) {
    d.prey = NOBODY;
    return false;
  }
  let prey = livingAt(world, d.prey);
  if (!prey || !isPrey(world, d, d.prey) || notices(world, d, prey, radius) === Number.POSITIVE_INFINITY) {
    d.prey = nearestPrey(world, d, radius);
    d.chaseUntil = step + giveUp;
    prey = livingAt(world, d.prey);
    if (!prey) return false;
  }
  if (step >= d.chaseUntil) {
    d.prey = NOBODY;
    d.ignoreUntil = step + giveUp;
    return false;
  }
  wantTo(d, prey.x, prey.y);
  const { reach } = d.bite;
  const near = d.radius + prey.radius + reach * STRIKE;
  if (
    notices(world, d, prey, near) < Number.POSITIVE_INFINITY &&
    laneInRange(d, prey, reach) &&
    sees(map, d.x, d.y, prey.x, prey.y)
  )
    startAttack(world, d, prey);
  return true;
};

const territory: Does<'territory'> = (_world, d, { radius }) => {
  const dx = d.denX - d.x;
  const dy = d.denY - d.y;
  const far = radius * (d.returning ? HOME : STRAYED);
  d.returning = dx * dx + dy * dy > far * far;
  if (d.returning) wantTo(d, d.denX, d.denY);
  return d.returning;
};

const found: number[] = [];

const seekFood: Does<'seek_food'> = (world, d, { radius }) => {
  const { food, step, map } = world;
  if (step < d.ignoreUntil) return false;
  const eater = { diet: d.kind.diet, sizeClass: d.sizeClass };
  let best = Number.POSITIVE_INFINITY;
  let target = -1;
  for (const i of food.grid.near(d.x, d.y, radius, found)) {
    if (food.left[i] === 0 || !mayEat(eater, food.kinds[i] as Resource)) continue;
    const x = food.x[i] as number;
    const y = food.y[i] as number;
    const d2 = (x - d.x) * (x - d.x) + (y - d.y) * (y - d.y);
    if (d2 >= best || !inRange(d, x, y) || !sees(map, d.x, d.y, x, y)) continue;
    best = d2;
    target = i;
  }
  if (target < 0) return false;
  const touch = d.radius + (food.kinds[target] as Resource).radius;
  // Touching it, it stays and grazes (`forage` takes the bites).
  if (best <= touch * touch) {
    d.wantX = 0;
    d.wantY = 0;
  } else wantTo(d, food.x[target] as number, food.y[target] as number);
  return true;
};

/** A kind that is null never applies: card M3.A1 writes them. */
export const BEHAVIOURS: { readonly [K in Behaviour['kind']]: Does<K> | null } = {
  wander: (world, d, { turn }) => roam(world, d, d.kind.speed * WANDER_PACE, turn, WANDER_TURN),
  drift: (world, d, { speed }) => roam(world, d, speed, DRIFT_EVERY, DRIFT_TURN),
  hunt,
  territory,
  seek_food: seekFood,
  flee: null,
  school: null,
  divide: null,
};

/** The behaviours' system in the step. While an organism is stunned or attacks, it chooses nothing. */
export function behave(world: World): void {
  for (const d of world.organisms) {
    if (d.health <= 0) continue;
    d.wantX = 0;
    d.wantY = 0;
    if (isStunned(world, d) || (isBiter(d) && isAttacking(d))) continue;
    if (world.step < d.detourUntil) {
      wantAlong(d, d.heading, d.pace);
      continue;
    }
    for (const data of d.kind.behaviours) {
      const does = BEHAVIOURS[data.kind] as Does<Behaviour['kind']> | null;
      if (does?.(world, d, data)) break;
    }
  }
}
