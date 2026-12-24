// What bursts on touch (docs/systems/ecosystem.md#spore-clouds): an organism whose data has an `onTouch` swells
// when the creature touches it, for its `warn` steps, then leaves a cloud round itself for its `duration`: whoever
// is in it swims at `slow` of its speed and takes `damage` once a second. It holds still all that time.

import { hurt } from '../damage';
import { emit } from '../events';
import type { World } from '../world';
import { type Dweller, UNTOUCHED } from './organism';

/** A cloud hurts whoever is in it on its first step and every so many steps after. */
export const CLOUD_HURTS_EVERY = 60;

/** A cloud in the water now: its place (u), its radius, the share of speed it leaves. */
export interface Cloud {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly slow: number;
}

interface Round {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

const touching = (a: Round, b: Round) => {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const most = a.radius + b.radius;
  return dx * dx + dy * dy < most * most;
};

/** Does it swell or hold a cloud now? Then it holds still. */
export function isBursting(d: Dweller): boolean {
  return d.swellFrom !== UNTOUCHED;
}

/** The clouds in the water this step, in the organisms' order. */
export function cloudsOf(world: World): Cloud[] {
  const out: Cloud[] = [];
  for (const d of world.organisms) {
    const touch = d.kind.onTouch;
    if (
      touch &&
      d.health > 0 &&
      isBursting(d) &&
      world.step >= d.swellFrom + touch.warn &&
      world.step < d.cloudUntil
    )
      out.push({ x: d.x, y: d.y, radius: touch.radius, slow: touch.slow });
  }
  return out;
}

/** The share of its speed something round keeps among these clouds: the slowest that touches it, else 1. */
export function slowIn(clouds: readonly Cloud[], x: number, y: number, radius: number): number {
  let share = 1;
  for (const c of clouds) {
    const dx = x - c.x;
    const dy = y - c.y;
    const most = c.radius + radius;
    if (dx * dx + dy * dy < most * most) share = Math.min(share, c.slow);
  }
  return share;
}

/** One step of one organism that bursts on touch: touched, swelling, a cloud, or ready again. */
export function stepSpores(world: World, d: Dweller): void {
  const touch = d.kind.onTouch;
  if (!touch || d.health <= 0) return;
  const { step, creature } = world;
  // Its cloud is gone: it is ready again.
  if (d.swellFrom !== UNTOUCHED && step >= d.cloudUntil) d.swellFrom = UNTOUCHED;
  if (d.swellFrom === UNTOUCHED) {
    if (world.ended === null && creature.health > 0 && touching(d, creature)) {
      d.swellFrom = step;
      d.cloudUntil = step + touch.warn + touch.duration;
      const { x, y, who, id, facing: angle } = d;
      emit(world, {
        type: 'warning_started',
        x,
        y,
        who,
        id,
        angle,
        radius: touch.radius,
        reach: 0,
        steps: touch.warn,
      });
    }
    return;
  }
  const burst = d.swellFrom + touch.warn;
  if (step < burst) return;
  if (step === burst)
    emit(world, {
      type: 'spore_burst',
      x: d.x,
      y: d.y,
      who: d.who,
      id: d.id,
      radius: touch.radius,
      steps: touch.duration,
    });
  if ((step - burst) % CLOUD_HURTS_EVERY !== 0 || touch.damage <= 0) return;
  const cloud = { x: d.x, y: d.y, radius: touch.radius };
  const hit = { damage: touch.damage, by: d.who, id: d.id, x: d.x, y: d.y, warned: d.swellFrom };
  if (creature.health > 0 && touching(cloud, creature)) hurt(world, creature, hit);
  // Nothing that bursts takes harm from a cloud.
  for (const o of world.organisms)
    if (o.health > 0 && !o.kind.onTouch && touching(cloud, o)) hurt(world, o, hit);
}
