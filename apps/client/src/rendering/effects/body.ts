// How the creature's own body answers what happens to it: it swells to a new size, flashes, and is squashed
// by a hit. Plain numbers, drawn only (the feel is game/creature/feel.ts); Creature.tsx wears them.
import { type Creature, PLAYER, type SimEvent, type World } from '@eb/game-core';
import { clamp, TAU } from '@eb/shared';
import { FAMILY, SCENE } from '../palette';

export const BODY = {
  /** The new size is reached and passed by `over` of itself at `peak` of the time, then it settles. */
  swell: { seconds: 0.5, over: 0.08, peak: 0.45 },
  hurt: { flash: 0.1, squash: 0.22, seconds: 0.25 },
  mutation: { flash: 0.6 },
  /** Camouflage: how fast the veil follows (a share a second), and the shimmer's pace (radians a second). */
  veil: { rate: 4, shimmer: 1.6 },
} as const;

export interface BodyState {
  /** The radius drawn now, in u. */
  radius: number;
  /** What it swells from and to, and for how long it has. */
  from: number;
  to: number;
  age: number;
  /** The skin's flash: its colour, how much of it shows (0 to 1), and the time it has left of `flashFor`. */
  flash: number;
  shine: number;
  flashLeft: number;
  flashFor: number;
  /** Where the last hit pushed it (radians), how flat it is that way (0 to 1), and the time left. */
  angle: number;
  squash: number;
  squashLeft: number;
  /** Camouflage's veil over the skin, 0 to 1, and its shimmer's phase (radians): veil.ts wears them. */
  veil: number;
  shimmer: number;
}

export function createBody(radius: number): BodyState {
  return {
    ...{ radius, from: radius, to: radius, age: BODY.swell.seconds },
    ...{
      flash: 0,
      shine: 0,
      flashLeft: 0,
      flashFor: 1,
      angle: 0,
      squash: 0,
      squashLeft: 0,
      veil: 0,
      shimmer: 0,
    },
  };
}

function flash(b: BodyState, color: number, seconds: number): void {
  b.flash = color;
  b.flashFor = seconds;
  b.flashLeft = seconds;
}

/** Takes in one event. */
export function bodyHears(b: BodyState, e: SimEvent, world: World): void {
  if (e.type === 'damaged' && e.who === PLAYER) {
    flash(b, SCENE.danger, BODY.hurt.flash);
    b.angle = e.angle;
    b.squashLeft = BODY.hurt.seconds;
  } else if (e.type === 'mutated') {
    const family = world.content.mutations.get(e.id)?.family;
    if (family) flash(b, FAMILY[family], BODY.mutation.flash);
  }
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (from: number, to: number, t: number) => from + (to - from) * t;

/** How hidden camouflage keeps the creature now, 0 to 1: how much nearer than `noticedAt` a hunter must come. */
export function hiddenOf(c: Creature): number {
  if (!c.camouflage || c.noticedAt <= 0) return 0;
  return clamp(1 - c.detection / c.noticedAt, 0, 1);
}

/**
 * One drawn frame of `seconds` toward `radius`, the simulation's, and toward `hidden` (`hiddenOf`); `still` is
 * reduced motion: no swell, no squash, no shimmer (the veil only fades).
 */
export function bodyStep(b: BodyState, radius: number, seconds: number, still: boolean, hidden = 0): void {
  if (radius !== b.to) {
    b.from = b.radius;
    b.to = radius;
    b.age = 0;
  }
  const { swell, hurt } = BODY;
  b.age = Math.min(swell.seconds, b.age + seconds);
  const t = still ? 1 : b.age / swell.seconds;
  const over = b.to * (1 + swell.over);
  b.radius =
    t < swell.peak
      ? mix(b.from, over, smooth(t / swell.peak))
      : mix(over, b.to, smooth((t - swell.peak) / (1 - swell.peak)));

  b.shine = clamp(b.flashLeft / b.flashFor, 0, 1);
  b.flashLeft = Math.max(0, b.flashLeft - seconds);
  b.squash = still ? 0 : hurt.squash * smooth(b.squashLeft / hurt.seconds);
  b.squashLeft = Math.max(0, b.squashLeft - seconds);
  b.veil += (hidden - b.veil) * Math.min(1, seconds * BODY.veil.rate);
  if (!still) b.shimmer = (b.shimmer + seconds * BODY.veil.shimmer) % TAU;
}
