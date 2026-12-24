// The player's creature (docs/systems/creature.md): made from its body's data, moved by the input.
import { datan2 } from '@eb/shared';
import { type Body, type FoodTag, MODULE_SIZE, type Mutation, type Synergy } from '@eb/shared/schemas';
import { type Living, PLAYER } from '../damage';
import { burstSpeed } from '../effects/burst';
import type { Charge } from '../effects/charge';
import { derive, type EffectOf, type Grown } from '../effects/stats';
import { emit } from '../events';
import { moveVector } from '../input';
import { fitsAt, type Mover, moveCircle, steer } from '../move/circle';
import { cloudsOf, slowIn } from '../organisms/spores';
import type { World, WorldMap } from '../world';

export interface Creature extends Mover, Living {
  /** Where it looks, in radians: 0 is east, π/2 is south. */
  facing: number;
  sizeClass: number;
  /** What it grew, in the order it did; changed only by `mutate`. */
  readonly mutations: Grown[];
  /** The synergies that are on, in the order they turned on; changed only by `mutate`. */
  readonly synergies: Synergy[];
  // What follows from the body, the size class and the mutations, `armor` too: set by `derive` only.
  /** Top speed in u per second. */
  speed: number;
  /** The most the velocity changes in one step (u per second). */
  accel: number;
  maxHealth: number;
  /** How far beyond its radius it absorbs food (u). */
  feedRadius: number;
  /** How far a hunter notices it in plain sight (u). */
  noticedAt: number;
  /** How far a hunter notices it now (u): `noticedAt`, less while camouflaged; set by `derive` and `conceal`. */
  detection: number;
  /** Biomass it gains for each one it eats. */
  growth: number;
  /** The effects it plays; of two of a kind the one grown last. */
  burst: EffectOf<'burst_on_turn'> | null;
  magnet: EffectOf<'magnet'> | null;
  regen: EffectOf<'regen'> | null;
  /** With the id of the mutation it comes from: what its hits are by. */
  pulse: (EffectOf<'pulse'> & { readonly id: string }) | null;
  camouflage: EffectOf<'camouflage'> | null;
  /** With the id of the synergy it comes from. */
  burstCharge: (EffectOf<'burst_charge'> & { readonly id: string }) | null;
  pulseFood: FoodTag | null;
  /** What its bursts left in the water, the oldest first. */
  charges: Charge[];
  /** The step the next pulse goes off; 0 before it is grown. */
  pulseAt: number;
  /** Seen in full before this step: it fed. */
  revealUntil: number;
  /** Where it was going, which a sharp turn is measured from (radians); a burst's end; when the next may start. */
  heading: number;
  burstUntil: number;
  burstReady: number;
  /** What it ate so far: biomass grows the body, energy fills evolution. */
  biomass: number;
  energy: number;
  /** What it can absorb. */
  diet: readonly FoodTag[];
  /** The place in `map.modules` it is in; −1 before the first step. */
  module: number;
}

/** Slower than this (u per second) it keeps looking where it looked. */
const FACING_SPEED = 0.05;

/** The radius and all that follows for a size class the body can reach; throws on any other. */
export function setSizeClass(creature: Creature, body: Body, sizeClass: number): void {
  const i = sizeClass - body.sizeClass;
  const radius = body.radius[i];
  if (radius === undefined || body.speedBySize[i] === undefined)
    throw new RangeError(`the body "${body.id}" has no size class ${sizeClass}`);
  creature.sizeClass = sizeClass;
  creature.radius = radius;
  derive(creature, body);
}

/** The creature at rest in the centre of the start cell, with its starting adaptation; throws where it does not fit. */
export function createCreature(body: Body, map: WorldMap, adaptation: Mutation | null = null): Creature {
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
    mutations: adaptation ? [{ mutation: adaptation, rank: 1 }] : [],
    synergies: [],
    ...{ speed: 0, accel: 0, maxHealth: 0, feedRadius: 0, growth: 1, armor: 0 },
    ...{ noticedAt: 0, detection: 0 },
    ...{ burst: null, magnet: null, heading: 0, burstUntil: 0, burstReady: 0 },
    ...{ regen: null, pulse: null, camouflage: null, pulseAt: 0, revealUntil: 0 },
    ...{ burstCharge: null, pulseFood: null, charges: [] },
    biomass: 0,
    energy: 0,
    diet: body.diet,
    module: -1,
  };
  setSizeClass(creature, body, body.sizeClass);
  creature.health = creature.maxHealth;
  if (!fitsAt(map, creature.x, creature.y, creature.radius))
    throw new RangeError(
      `createWorld: "${body.id}" does not fit at the start (${map.start.x}, ${map.start.y})`,
    );
  return creature;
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
  const move = moveVector(world.input);
  // A spore cloud it is in slows it (organisms/spores.ts).
  const speed = burstSpeed(world, move) * slowIn(cloudsOf(world), c.x, c.y, c.radius);
  steer(c, move.x * speed, move.y * speed, c.accel);
  moveCircle(world.map, c);
  if (c.vx * c.vx + c.vy * c.vy > FACING_SPEED * FACING_SPEED) c.facing = datan2(c.vy, c.vx);
  enterModule(world);
}
