// Where an arrow stands for what is out of view: on the edge of a box, on the line from the creature to it.

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function isInside(box: Box, p: Point): boolean {
  return p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom;
}

export const within = (value: number, min: number, max: number) =>
  Math.min(Math.max(min, max), Math.max(min, value));

/** How far along `by` it goes from `from` until it meets `min` or `max`, as a share of `by`. */
function share(from: number, by: number, min: number, max: number): number {
  if (by === 0) return Number.POSITIVE_INFINITY;
  return ((by > 0 ? max : min) - from) / by;
}

/** Whole pixels and degrees; 0 degrees points right, 90 down. */
export function edgeOf(box: Box, from: Point, to: Point): { x: number; y: number; angle: number } {
  const x = within(from.x, box.left, box.right);
  const y = within(from.y, box.top, box.bottom);
  const dx = to.x - x;
  const dy = to.y - y;
  const along = Math.min(1, share(x, dx, box.left, box.right), share(y, dy, box.top, box.bottom));
  return {
    x: Math.round(x + dx * along),
    y: Math.round(y + dy * along),
    angle: Math.round((Math.atan2(dy, dx) * 180) / Math.PI),
  };
}
