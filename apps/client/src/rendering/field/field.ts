// The development field (`/?field`) as data: about 300 boxes and spheres in every material slot, scattered
// round the start, to judge the light, the materials, the camera and what a frame costs.
import { Rng, TAU } from '@eb/shared';
import { MATERIAL_SLOTS, type MaterialSlot } from '@eb/shared/rules/assets';

export type Shape = 'box' | 'sphere';

export interface Thing {
  x: number;
  y: number;
  z: number;
  size: number;
  turn: number;
}

export interface Batch {
  slot: MaterialSlot;
  shape: Shape;
  things: Thing[];
}

/** Half the field's side, in u. */
export const FIELD = 16;
/** The circle the follower swims, free of things. */
export const PATH = { radius: 3, clear: 1.2, speed: 1.8 } as const;
const PER_BATCH = 9;

/** One batch per slot and shape: each is one draw call, and one more in the shadow pass. */
export function batches(): Batch[] {
  const rng = new Rng('field').fork('things');
  const place = (): Thing => {
    for (;;) {
      const x = (rng.next() * 2 - 1) * FIELD;
      const z = (rng.next() * 2 - 1) * FIELD;
      const size = 0.3 + rng.next() * 0.7;
      const turn = rng.next() * TAU;
      if (Math.abs(Math.sqrt(x * x + z * z) - PATH.radius) > PATH.clear + size / 2)
        return { x, y: size / 2, z, size, turn };
    }
  };
  return MATERIAL_SLOTS.flatMap((slot) =>
    (['box', 'sphere'] as const).map((shape) => ({
      slot,
      shape,
      things: Array.from({ length: PER_BATCH }, place),
    })),
  );
}

/** Where the follower is after `seconds` on its circle, and its velocity. */
export function swim(seconds: number) {
  const a = (seconds * PATH.speed) / PATH.radius;
  return {
    x: Math.sin(a) * PATH.radius,
    z: Math.cos(a) * PATH.radius,
    vx: Math.cos(a) * PATH.speed,
    vz: -Math.sin(a) * PATH.speed,
  };
}

/** `?field=3` is the view of size class 3. */
export function fieldSize(search: string): number {
  return Math.min(5, Math.max(1, Number(new URLSearchParams(search).get('field')) || 1));
}
