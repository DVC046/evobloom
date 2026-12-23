// The player's creature (docs/systems/creature.md): made from its body's data, moved by the input.
import { datan2 } from '@eb/shared';
import { type Body, type FoodTag, MODULE_SIZE } from '@eb/shared/schemas';
import { type Living, PLAYER } from '../damage';
import { emit } from '../events';
import { moveVector } from '../input';
import { fitsAt, type Mover, moveCircle } from '../move/circle';
import type { World, WorldMap } from '../world';

export interface Creature extends Mover, Living {
  /** Where it looks, in radians: 0 is east, π/2 is south. */
  facing: number;
  sizeClass: number;
  /** From the body at this size class (`setSizeClass`): top speed in u per second. */
  speed: number;
  /** The most the velocity changes in one step (u per second). */
  accel: number;
  /** What it ate so far: biomass grows the body, energy fills evolution. */
  biomass: number;
  energy: number;
  /** What it can absorb, and how far beyond its radius (u). */
  diet: readonly FoodTag[];
  feedRadius: number;
  /** The place in `map.modules` it is in; −1 before the first step. */
  module: number;
}

/** Slower than this (u per second) it keeps looking where it looked. */
const FACING_SPEED = 0.05;

/** Radius and speed for a size class the body can reach; throws on any other. */
export function setSizeClass(creature: Creature, body: Body, sizeClass: number): void {
  const i = sizeClass - body.sizeClass;
  const radius = body.radius[i];
  const bySize = body.speedBySize[i];
  if (radius === undefined || bySize === undefined)
    throw new RangeError(`the body "${body.id}" has no size class ${sizeClass}`);
  creature.sizeClass = sizeClass;
  creature.radius = radius;
  creature.speed = body.speed * bySize;
  creature.accel = creature.speed / body.accel;
}

/** The creature at rest in the centre of the start cell; throws where it does not fit. */
export function createCreature(body: Body, map: WorldMap): Creature {
  const creature: Creature = {
    who: PLAYER,
    x: map.start.x + 0.5,
    y: map.start.y + 0.5,
    vx: 0,
    vy: 0,
    facing: 0,
    health: body.health,
    mercy: body.invulnerable,
    safeUntil: 0,
    sizeClass: body.sizeClass,
    radius: 0,
    speed: 0,
    accel: 0,
    biomass: 0,
    energy: 0,
    diet: body.diet,
    feedRadius: body.feedRadius,
    module: -1,
  };
  setSizeClass(creature, body, body.sizeClass);
  if (!fitsAt(map, creature.x, creature.y, creature.radius))
    throw new RangeError(
      `createWorld: "${body.id}" does not fit at the start (${map.start.x}, ${map.start.y})`,
    );
  return creature;
}

/** The velocity goes toward what the input asks for, by at most `accel`. */
function accelerate(world: World): void {
  const c = world.creature;
  const move = moveVector(world.input);
  const dx = move.x * c.speed - c.vx;
  const dy = move.y * c.speed - c.vy;
  const length = Math.sqrt(dx * dx + dy * dy);
  const part = length > c.accel ? c.accel / length : 1;
  c.vx += dx * part;
  c.vy += dy * part;
}

function enterModule(world: World): void {
  const { creature: c, map } = world;
  const place = Math.floor(c.y / MODULE_SIZE) * map.cols + Math.floor(c.x / MODULE_SIZE);
  if (place === c.module) return;
  c.module = place;
  const module = map.modules[place];
  if (module)
    emit(world, { type: 'module_entered', x: c.x, y: c.y, place, id: module.id, role: module.role });
}

/** The creature's system in the step. */
export function swim(world: World): void {
  const c = world.creature;
  accelerate(world);
  moveCircle(world.map, c);
  if (c.vx * c.vx + c.vy * c.vy > FACING_SPEED * FACING_SPEED) c.facing = datan2(c.vy, c.vx);
  enterModule(world);
}
