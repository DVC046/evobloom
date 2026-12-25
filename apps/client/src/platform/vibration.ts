// Vibration (docs/systems/settings.md): a short buzz when the creature is hurt and when a mutation grows. Silent
// where the device or the browser has none (a desktop, Safari), and when the setting is off.
import { PLAYER, type SimEvent } from '@eb/game-core';

/** A buzz in milliseconds: on, off, on … */
export type Buzz = readonly number[];

const HURT: Buzz = [35];
const MUTATED: Buzz = [20, 60, 40];

/** The buzz of what a frame's steps did, the strongest of them, or null. */
export function buzzOf(heard: readonly SimEvent[]): Buzz | null {
  let buzz: Buzz | null = null;
  for (const e of heard) {
    if (e.type === 'mutated') return MUTATED;
    if (e.type === 'damaged' && e.who === PLAYER) buzz = HURT;
  }
  return buzz;
}

interface Vibrating {
  vibrate?: (pattern: number | number[]) => boolean;
}

/** Buzzes, where the device can; false where it cannot or the browser refused. */
export function vibrate(buzz: Buzz, nav: Vibrating | undefined = globalThis.navigator): boolean {
  try {
    return nav?.vibrate?.([...buzz]) ?? false;
  } catch {
    return false;
  }
}
