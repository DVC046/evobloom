// Health and hurt (docs/systems/creature.md#health): `hurt` is the only way anything loses health.
import { datan2 } from '@eb/shared';
import { MAX_HIT_DAMAGE, MIN_WARNING_STEPS } from '@eb/shared/schemas';
import { emit, endRun } from './events';
import type { World } from './world';

/** `who` of the player's creature; an organism's is its index, 0 and up. */
export const PLAYER = -1;

/** Something round with health. */
export interface Living {
  readonly who: number;
  x: number;
  y: number;
  radius: number;
  health: number;
  /** What it takes off every hit. */
  armor: number;
  /** Steps without further damage after a hit. */
  readonly mercy: number;
  /** The first step it can be hurt again. */
  safeUntil: number;
}

export interface Hit {
  readonly damage: number;
  /** Who deals it, and its content id. */
  readonly by: number;
  readonly id: string;
  /** Where it comes from (u). */
  readonly x: number;
  readonly y: number;
  /** The step its warning started. */
  readonly warned: number;
}

/**
 * Takes a hit's damage, at most `MAX_HIT_DAMAGE` and less the victim's armour, unless the victim is in its mercy steps or dead; returns
 * what it took. The player's death ends the run. Throws on a hit on the player that did not warn for
 * `MIN_WARNING_STEPS`: that is a bug in the rules, never a turn of the game.
 */
export function hurt(world: World, victim: Living, hit: Hit): number {
  const { step } = world;
  if (victim.who === PLAYER && step - hit.warned < MIN_WARNING_STEPS)
    throw new Error(`hurt: "${hit.id}" warned only ${step - hit.warned} steps`);
  if (victim.health <= 0 || step < victim.safeUntil) return 0;
  const amount = Math.min(Math.min(hit.damage, MAX_HIT_DAMAGE) - victim.armor, victim.health);
  if (amount <= 0) return 0;

  victim.health -= amount;
  victim.safeUntil = step + 1 + victim.mercy;
  const { who, x, y, health: left } = victim;
  const { by, id } = hit;
  emit(world, { type: 'damaged', x, y, who, by, id, amount, left, angle: datan2(y - hit.y, x - hit.x) });
  if (left <= 0) {
    emit(world, { type: 'died', x, y, who, by, id });
    if (who === PLAYER) endRun(world, 'died', x, y);
  }
  return amount;
}

/** Something that can be stunned: it neither moves nor attacks before this step. */
export interface Stunnable {
  stunnedUntil: number;
}

/** Stuns for this many steps, the current one included; a shorter stun never cuts a longer one. */
export function stun(world: World, target: Stunnable, steps: number): void {
  target.stunnedUntil = Math.max(target.stunnedUntil, world.step + steps);
}

export function isStunned(world: World, target: Stunnable): boolean {
  return world.step < target.stunnedUntil;
}
