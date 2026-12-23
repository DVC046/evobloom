// The curves and numbers the effects' drawings share. Plain numbers.

export const smooth = (t: number) => t * t * (3 - 2 * t);
export const out = (t: number) => 1 - (1 - t) ** 3;
/** Evenly spread numbers, 0 to 1: the same each time, never in a row. */
export const spread = (i: number) => (i * 0.618034) % 1;
/** How high the middle of a creature is, in radii. */
export const MIDDLE = 0.8;
