// What an organism does (ADR 0013, docs/systems/ecosystem.md#behaviours): the first behaviour in its data's
// list that applies this step says where it wants to go. One entry in `BEHAVIOURS` for each kind.
import { clamp, datan2, dcos, dsin, PI, TAU, wrapAngle } from '@eb/shared';
import type { Behaviour, Resource } from '@eb/shared/schemas';
import { isAttacking, startAttack } from '../attack/attack';
import { isStunned, type Living, PLAYER } from '../damage';
import { emit } from '../events';
import { mayEat } from '../feed';
import { fitsAt } from '../move/circle';
import {
  createDweller,
  type Dweller,
  inRange,
  isBiter,
  isTurnOf,
  livingAt,
  NO_AIM,
  NOBODY,
} from '../organisms/organism';
import { sees } from '../organisms/sight';
import { nextOn } from '../organisms/way';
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
/** How far past its own edge it looks for rock in its way (u), and the turns it tries, in this order. */
const LOOK_AHEAD = 1;
const WAYS = [0, PI / 4, -PI / 4, PI / 2, -PI / 2, (3 * PI) / 4, (-3 * PI) / 4] as const;
/** A school's member turns a little by itself this often (steps), by up to so much (radians). */
const SCHOOL_EVERY = 60;
const SCHOOL_TURN = PI / 4;
/** Members keep this many of their radii between their centres. */
const APART = 4;
/** It heeds about this many of those near in a step, others in the next: a large school costs no more each. */
const HEEDED = 8;
/** Places round itself that what divides tries for its other half. */
const SPLIT_TRIES = 8;
/** The halves swim apart so long before either turns. */
const SPLIT_STEPS = 60;

/** Whom the last look around found; read before the next look. */
const near: number[] = [];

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

/** The direction nearest to this one without rock just ahead; this one when there is none. */
function openWay(world: World, d: Dweller, angle: number): number {
  const ahead = d.radius + LOOK_AHEAD;
  for (const turn of WAYS) {
    const way = angle + turn;
    if (sees(world.map, d.x, d.y, d.x + dcos(way) * ahead, d.y + dsin(way) * ahead)) return wrapAngle(way);
  }
  return angle;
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

/** How far away it notices this prey: the player's creature by its detection too. */
function notices(world: World, d: Dweller, prey: Living, radius: number): number {
  const reach = prey.who === PLAYER ? Math.min(radius, world.creature.detection) : radius;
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
  let nearest = NOBODY;
  const look = (who: number) => {
    const prey = livingAt(world, who);
    if (!prey || !isPrey(world, d, who)) return;
    const d2 = notices(world, d, prey, radius);
    if (d2 > best || d2 === Number.POSITIVE_INFINITY || (d2 === best && who > nearest)) return;
    if (!sees(world.map, d.x, d.y, prey.x, prey.y)) return;
    best = d2;
    nearest = who;
  };
  look(PLAYER);
  for (const who of world.crowd.near(d.x, d.y, radius, near)) look(who);
  return nearest;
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
  // A guest has no den to go back to.
  if (d.range === Number.POSITIVE_INFINITY) return false;
  const dx = d.denX - d.x;
  const dy = d.denY - d.y;
  const far = radius * (d.returning ? HOME : STRAYED);
  d.returning = dx * dx + dy * dy > far * far;
  if (d.returning) wantTo(d, d.denX, d.denY);
  return d.returning;
};

const found: number[] = [];

/** The nearest it may eat, in sight; what it already goes for comes first: between two as far it would swing for ever. */
const seekFood: Does<'seek_food'> = (world, d, { radius }) => {
  const { food, step, map, organisms, crowd } = world;
  const before = d.aim;
  d.aim = NO_AIM;
  if (step < d.ignoreUntil) return false;
  const eater = { diet: d.kind.diet, sizeClass: d.sizeClass };
  let best = Number.POSITIVE_INFINITY;
  let [toX, toY, touch] = [0, 0, 0];
  const look = (aim: number, x: number, y: number, size: number) => {
    const d2 = aim === before ? -1 : (x - d.x) * (x - d.x) + (y - d.y) * (y - d.y);
    if (d2 >= best || !inRange(d, x, y) || !sees(map, d.x, d.y, x, y)) return;
    best = d2;
    d.aim = aim;
    toX = x;
    toY = y;
    touch = d.radius + size;
  };
  for (const i of food.grid.near(d.x, d.y, radius, found)) {
    const kind = food.kinds[i] as Resource;
    if (food.left[i] !== 0 && mayEat(eater, kind))
      look(i, food.x[i] as number, food.y[i] as number, kind.radius);
  }
  // What does not bite absorbs organisms too (`forage`): their aims come after the food's.
  for (const who of d.bite ? [] : crowd.near(d.x, d.y, radius, near)) {
    const o = organisms[who] as Dweller;
    if (mayEat(eater, o)) look(food.count + who, o.x, o.y, 0);
  }
  if (d.aim === NO_AIM) return false;
  // Touching food, it stays and grazes (`forage` takes the bites).
  const dx = toX - d.x;
  const dy = toY - d.y;
  if (d.aim < food.count && dx * dx + dy * dy <= touch * touch) {
    d.wantX = 0;
    d.wantY = 0;
  } else wantTo(d, toX, toY);
  return true;
};

/** Away from all that could eat it and that it notices and sees, from the nearest the most; round rock in its way. */
const flee: Does<'flee'> = (world, d, { radius }) => {
  let x = 0;
  let y = 0;
  let threats = 0;
  const shun = (who: number) => {
    const threat = livingAt(world, who);
    if (!threat) return;
    const eater = who === PLAYER ? world.creature : (world.organisms[who] as Dweller);
    const diet = 'diet' in eater ? eater.diet : eater.kind.diet;
    if (!mayEat({ diet, sizeClass: eater.sizeClass }, d)) return;
    const reach = who === PLAYER ? Math.min(radius, world.creature.detection) : radius;
    const dx = d.x - threat.x;
    const dy = d.y - threat.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > reach * reach || !sees(world.map, d.x, d.y, threat.x, threat.y)) return;
    threats++;
    if (d2 === 0) return;
    x += dx / d2;
    y += dy / d2;
  };
  shun(PLAYER);
  for (const who of world.crowd.near(d.x, d.y, radius, near)) shun(who);
  if (threats === 0) return false;
  // Right between two, or under one, it goes on as it was.
  d.heading = openWay(world, d, x === 0 && y === 0 ? d.heading : datan2(y, x));
  wantAlong(d, d.heading, d.kind.speed);
  return true;
};

/** With others of its kind: their way, toward their middle, not too close, and a little its own way. */
const school: Does<'school'> = (world, d, { radius }) => {
  const apart = d.radius * APART;
  const pace = d.kind.speed * WANDER_PACE;
  let others = 0;
  let [x, y, vx, vy, awayX, awayY] = [0, 0, 0, 0, 0, 0];
  world.crowd.near(d.x, d.y, radius, near);
  const every = Math.ceil(near.length / HEEDED);
  for (let i = (world.step + d.who) % every; i < near.length; i += every) {
    const o = world.organisms[near[i] as number] as Dweller;
    if (o === d || o.id !== d.id) continue;
    const dx = o.x - d.x;
    const dy = o.y - d.y;
    others++;
    x += dx;
    y += dy;
    vx += o.vx;
    vy += o.vy;
    const length = Math.sqrt(dx * dx + dy * dy);
    if (length === 0 || length >= apart) continue;
    const push = (1 - length / apart) / length;
    awayX -= dx * push;
    awayY -= dy * push;
  }
  if (others === 0) return false;
  // One look for all of them: rock between it and their middle, and it swims by itself.
  if (!sees(world.map, d.x, d.y, d.x + x / others, d.y + y / others)) return false;
  if (world.step >= d.turnAt) {
    d.heading += stream(world, `organism:${d.who}`).range(-SCHOOL_TURN, SCHOOL_TURN);
    d.turnAt = world.step + SCHOOL_EVERY;
  }
  const toX = dcos(d.heading) + vx / (others * pace) + x / (others * radius) + awayX * 2;
  const toY = dsin(d.heading) + vy / (others * pace) + y / (others * radius) + awayY * 2;
  d.heading = openWay(world, d, datan2(toY, toX));
  wantAlong(d, d.heading, pace);
  return true;
};

/** Every so often, while there are fewer than `cap` of its kind, a second one parts from it where there is room. */
const divide: Does<'divide'> = (world, d, { every, cap }) => {
  const { organisms, step, map } = world;
  const rng = stream(world, `organism:${d.who}`);
  // Each begins at a time of its own, so that a pool does not divide all at once.
  if (d.divideAt === 0) d.divideAt = step + rng.int(1, every);
  if (step < d.divideAt) return false;
  d.divideAt = step + every;
  let living = 0;
  for (const o of organisms) if (o.health > 0 && o.id === d.id) living++;
  if (living >= cap) return false;
  const first = rng.range(0, TAU);
  for (let i = 0; i < SPLIT_TRIES; i++) {
    const angle = wrapAngle(first + (i * TAU) / SPLIT_TRIES);
    const x = d.x + dcos(angle) * d.radius * 2;
    const y = d.y + dsin(angle) * d.radius * 2;
    if (!fitsAt(map, x, y, d.radius) || !inRange(d, x, y) || !sees(map, d.x, d.y, x, y)) continue;
    const half = { ...createDweller(organisms.length, d.kind, x, y), denX: d.denX, denY: d.denY };
    half.heading = angle;
    half.facing = angle;
    half.turnAt = step + SPLIT_STEPS;
    half.divideAt = d.divideAt;
    organisms.push(half);
    d.heading = wrapAngle(angle + PI);
    d.turnAt = half.turnAt;
    emit(world, { type: 'divided', x, y, who: half.who, from: d.who, id: d.id });
    return true;
  }
  return false;
};

export const BEHAVIOURS: { readonly [K in Behaviour['kind']]: Does<K> } = {
  wander: (world, d, { turn }) => roam(world, d, d.kind.speed * WANDER_PACE, turn, WANDER_TURN),
  drift: (world, d, { speed }) => roam(world, d, speed, DRIFT_EVERY, DRIFT_TURN),
  hunt,
  territory,
  seek_food: seekFood,
  flee,
  school,
  divide,
};

/** Along its way across the pool at top speed; at its end it has none, and leaves. */
function cross(world: World, d: Dweller): boolean {
  if (!d.way) return false;
  const next = nextOn(world.map, d.way, d);
  if (!next) return false;
  if (next.left === 0) {
    d.way = null;
    d.visit = 'leaves';
    return false;
  }
  d.heading = datan2(next.y + 0.5 - d.y, next.x + 0.5 - d.x);
  wantAlong(d, d.heading, d.kind.speed);
  return true;
}

/** The behaviours' system in the step. While an organism is stunned or attacks, it chooses nothing. */
export function behave(world: World): void {
  const { organisms, crowd } = world;
  crowd.fill(organisms);
  // Who is born in this step chooses from the next one on.
  const count = organisms.length;
  for (let who = 0; who < count; who++) {
    const d = organisms[who] as Dweller;
    if (d.health <= 0) continue;
    const free = !isStunned(world, d) && world.step >= d.detourUntil;
    const wants = d.wantX !== 0 || d.wantY !== 0;
    if (free && wants && !d.bite && !isTurnOf(world, who)) continue;
    d.wantX = 0;
    d.wantY = 0;
    if (isStunned(world, d) || (isBiter(d) && isAttacking(d))) continue;
    if (world.step < d.detourUntil) {
      wantAlong(d, d.heading, d.pace);
      continue;
    }
    for (const data of d.kind.behaviours) {
      // Only prey draws it off its way.
      if (data.kind !== 'hunt' && cross(world, d)) break;
      const does = BEHAVIOURS[data.kind] as Does<Behaviour['kind']>;
      if (does(world, d, data)) break;
    }
  }
}
