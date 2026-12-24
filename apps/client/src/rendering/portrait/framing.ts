// How a portrait frames what it shows: a square round its bounds as the camera sees them. Plain numbers.

/** What the camera sees of a thing: left, right, bottom, top, in its own right and up. */
export interface Extent {
  l: number;
  r: number;
  b: number;
  t: number;
}

export interface Frame {
  x: number;
  y: number;
  /** Half the square's side. */
  half: number;
}

/** Air round what is shown. */
const MARGIN = 1.08;
/** How much of its square the smallest creature fills, against the biggest. */
const SMALLEST = 0.68;
const BIGGEST_CLASS = 5;
/** A part's picture: air round the part, and at least this share of the whole creature. */
const PART_MARGIN = 1.25;
const PART_SHARE = 0.66;

const halfOf = (e: Extent) => Math.max(e.r - e.l, e.t - e.b) / 2;

export function sizeShare(sizeClass: number): number {
  const at = Math.min(1, Math.max(0, (sizeClass - 1) / (BIGGEST_CLASS - 1)));
  return SMALLEST + (1 - SMALLEST) * at;
}

/** Round all of it, or, with a `part`, close to that. */
export function frameOf(all: Extent, share = 1, part: Extent | null = null): Frame {
  const on = part ?? all;
  const half = part
    ? Math.max(halfOf(part) * PART_MARGIN, halfOf(all) * PART_SHARE)
    : (halfOf(all) * MARGIN) / share;
  return { x: (on.l + on.r) / 2, y: (on.b + on.t) / 2, half: Math.max(half, 1e-3) };
}
