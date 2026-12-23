// The title's diorama as data: where the rocks, the algae and the drifting motes of the little pool sit.
// No three here, so it is tested without a renderer.
import { Rng, TAU } from '@eb/shared';

/** The pool's radius in u. */
export const POOL = 4.2;

export interface Rock {
  x: number;
  z: number;
  size: number;
  turn: number;
}

export interface Mote {
  x: number;
  y: number;
  z: number;
  phase: number;
}

/** Rocks on the far rim, out of the creature's way; the near rim stays open for the camera. */
export function rocks(): Rock[] {
  const rng = new Rng('title').fork('rocks');
  return Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI * (0.9 + (i / 8) * 1.2) + (rng.next() - 0.5) * 0.25;
    const r = POOL - 0.4 - rng.next() * 0.6;
    return {
      x: Math.cos(angle) * r,
      z: Math.sin(angle) * r,
      size: 0.35 + rng.next() * 0.45,
      turn: rng.next() * TAU,
    };
  });
}

/** Algae fronds in two clumps. */
export function fronds(): Rock[] {
  const rng = new Rng('title').fork('fronds');
  const clumps = [
    { x: -2.2, z: -1.4 },
    { x: 2.1, z: -2 },
  ];
  return clumps.flatMap((c) =>
    Array.from({ length: 5 }, () => ({
      x: c.x + (rng.next() - 0.5) * 0.9,
      z: c.z + (rng.next() - 0.5) * 0.9,
      size: 0.5 + rng.next() * 0.6,
      turn: rng.next() * TAU,
    })),
  );
}

/** Nutrient motes floating above the floor. */
export function motes(): Mote[] {
  const rng = new Rng('title').fork('motes');
  return Array.from({ length: 24 }, () => {
    const angle = rng.next() * TAU;
    const r = 0.8 + rng.next() * (POOL - 1.2);
    return {
      x: Math.cos(angle) * r,
      y: 0.3 + rng.next() * 1.6,
      z: Math.sin(angle) * r,
      phase: rng.next() * TAU,
    };
  });
}
