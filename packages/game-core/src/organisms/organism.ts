// The organisms of a pool (docs/systems/ecosystem.md#organisms): their state. What one does is chosen in
// behaviours/, how it moves is in organisms/move.ts, where it begins in organisms/populate.ts.
import type { FoodTag, Organism } from '@eb/shared/schemas';
import { type Attack, type AttackData, type Biter, createAttack, hashAttack } from '../attack/attack';
import { type Living, PLAYER, type Stunnable } from '../damage';
import type { Hasher } from '../hash';
import type { Mover } from '../move/circle';
import type { World } from '../world';

/** In `Dweller.prey`: it hunts nothing. */
export const NOBODY = -2;

/** One organism in the pool. `who` is its index in `world.organisms`, for the whole run: the dead stay, at no health. */
export interface Dweller extends Living, Mover, Stunnable {
  /** Its content id, and its data. */
  readonly id: string;
  readonly kind: Organism;
  /** What it is as food. */
  readonly food: FoodTag;
  readonly sizeClass: number;
  /** Radians: 0 is east, a quarter turn is south. */
  facing: number;
  /** Null when it does not bite. */
  readonly bite: AttackData | null;
  readonly attack: Attack;
  /** Its den (u), and how far from it its centre may ever be: infinite without a territory. */
  readonly denX: number;
  readonly denY: number;
  readonly range: number;
  /** The velocity its behaviour asks for (u per second); set anew every step. */
  wantX: number;
  wantY: number;
  /** Where it swims when nothing draws it (radians), and the step it next turns. */
  heading: number;
  turnAt: number;
  /** Whom it hunts (a `who`, or `NOBODY`), and the step it gives up. */
  prey: number;
  chaseUntil: number;
  /** Until this step neither prey nor food draws it: it gave up, or could not get there. */
  ignoreUntil: number;
  /** On its way back to its den. */
  returning: boolean;
  /** Steps in a row it got nowhere; then it swims along `heading` at `pace` until `detourUntil`. */
  stalled: number;
  pace: number;
  detourUntil: number;
}

export function createDweller(who: number, kind: Organism, x: number, y: number): Dweller {
  let range = Number.POSITIVE_INFINITY;
  for (const b of kind.behaviours) if (b.kind === 'territory') range = Math.min(range, b.radius);
  return {
    ...{ who, id: kind.id, kind, x, y, vx: 0, vy: 0, facing: 0, radius: kind.radius },
    ...{ health: kind.health, armor: 0, mercy: 0, safeUntil: 0, stunnedUntil: 0 },
    food: kind.role === 'nutrient' ? 'nutrient' : 'organism',
    sizeClass: kind.sizeClass,
    bite: kind.attack ?? null,
    attack: createAttack(),
    ...{ denX: x, denY: y, range, wantX: 0, wantY: 0, heading: 0, turnAt: 0 },
    ...{ prey: NOBODY, chaseUntil: 0, ignoreUntil: 0, returning: false },
    ...{ stalled: 0, pace: 0, detourUntil: 0 },
  };
}

export function isBiter(d: Dweller): d is Dweller & Biter {
  return d.bite !== null;
}

/** The player's creature or an organism by its `who`; null when it is dead or nobody. */
export function livingAt(world: World, who: number): Living | null {
  const found = who === PLAYER ? world.creature : world.organisms[who];
  return found && found.health > 0 ? found : null;
}

/** Is a place at most `range` (less `margin`) from its den? */
export function inRange(d: Dweller, x: number, y: number, margin = 0): boolean {
  if (d.range === Number.POSITIVE_INFINITY) return true;
  const dx = x - d.denX;
  const dy = y - d.denY;
  const most = Math.max(0, d.range - margin);
  return dx * dx + dy * dy <= most * most;
}

/** The organisms in the world's hash. The dead count by their number only: nothing reads the rest. */
export function hashOrganisms(h: Hasher, organisms: readonly Dweller[]): void {
  h.u32(organisms.length);
  for (const d of organisms) {
    if (d.health <= 0) {
      h.u32(0);
      continue;
    }
    h.str(d.id).nums([d.x, d.y, d.vx, d.vy, d.facing, d.health, d.denX, d.denY, d.heading, d.pace]);
    h.u32(d.safeUntil).u32(d.stunnedUntil).u32(d.turnAt).u32(d.prey).u32(d.chaseUntil);
    h.u32(d.ignoreUntil)
      .u32(d.returning ? 1 : 0)
      .u32(d.stalled)
      .u32(d.detourUntil);
    hashAttack(h, d.attack);
  }
}
