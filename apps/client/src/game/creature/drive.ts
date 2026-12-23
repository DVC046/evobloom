// What the creature does, which its parts' clips follow (parts.ts, docs/systems/pool-scene.md#the-creature-and-the-pool):
// read off the session's events and world once a drawn frame. Only the contract's clip names here: a part plays
// a cue if its glb has the clip, so no mutation is named.
import { PLAYER, type SimEvent } from '@eb/game-core';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';

/** What the parts' loops follow (`PART_LOOPS`). */
export interface Drive {
  /** Its speed, a share of its top speed, 0 to 1. */
  pace: number;
  /** 1 at a meal, falling to 0 over `FED_SECONDS`. */
  fed: number;
  /** Camouflage's veil over the skin, 0 to 1. */
  veil: number;
}

/** A one-off clip for the parts that have it (`PART_ONCE`), over `seconds` when the cue knows how long. */
export interface PartCue {
  clip: string;
  seconds?: number;
}

/** How long a meal quickens the pores. */
export const FED_SECONDS = 1.2;

export function createDrive(): Drive {
  return { pace: 0, fed: 0, veil: 0 };
}

/** What an event of the run does to the parts: a meal feeds the drive; hurt, a heal and the pulse are cues. */
export function driveHears(d: Drive, e: SimEvent): PartCue | null {
  switch (e.type) {
    case 'fed':
      d.fed = 1;
      return null;
    case 'eaten':
      if (e.by === PLAYER) d.fed = 1;
      return null;
    case 'damaged':
      return e.who === PLAYER ? { clip: 'brace' } : null;
    case 'healed':
      return { clip: 'mend' };
    case 'pulse_charging':
      return { clip: 'charge', seconds: e.steps / STEPS_PER_SECOND };
    case 'pulse_fired':
      return { clip: 'discharge' };
    default:
      return null;
  }
}

/** One drawn frame of `seconds`: `speed` and `top` in u a second, `veil` as the body's (effects/body.ts). */
export function driveStep(d: Drive, speed: number, top: number, veil: number, seconds: number): void {
  d.pace = top > 0 ? Math.min(1, speed / top) : 0;
  d.fed = Math.max(0, d.fed - seconds / FED_SECONDS);
  d.veil = veil;
}

/**
 * A burst has no event: its end step changes when one starts (game-core's effects/burst.ts). Called once a
 * drawn frame with the world's, it cues `burst` for as long as a burst begun since the last call lasts.
 */
export function burstWatch(until: number): (until: number, step: number) => PartCue | null {
  let last = until;
  return (now, step) => {
    if (now === last) return null;
    last = now;
    return now > step ? { clip: 'burst', seconds: (now - step) / STEPS_PER_SECOND } : null;
  };
}
