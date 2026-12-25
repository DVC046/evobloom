// How the controls feel (docs/game/14-controls.md), in one table, and the arithmetic from a thumb, a
// cursor or keys to a move no longer than 1. No DOM here. Axes follow the screen and the grid alike:
// x right and east, y down and south.

export const CONTROLS = {
  /** The floating stick, in CSS pixels: nothing below `dead`, full speed from `full` on. */
  stick: { dead: 6, full: 48 },
  /** Swimming towards a place (follow-finger, the mouse), in world units from the creature. */
  aim: { dead: 0.15, full: 1.5 },
} as const;

/** What a thumb does: a stick where it lands, the creature swims to where it is held, or a stick fixed in a corner. */
export type TouchMode = 'stick' | 'follow' | 'fixed';

/** The stick's size setting: its full reach, and the stick drawn, scaled by this. */
export const STICK_SCALE = { small: 0.75, normal: 1, large: 1.35 } as const;
export type StickSize = keyof typeof STICK_SCALE;

export interface Vec {
  x: number;
  y: number;
}

/** The direction of (x, y); its strength rises from 0 at `dead` to 1 at `full`. */
function ramp(x: number, y: number, { dead, full }: { dead: number; full: number }): Vec {
  const length = Math.hypot(x, y);
  if (!(length > dead)) return { x: 0, y: 0 };
  const strength = Math.min(1, (length - dead) / (full - dead));
  return { x: (x / length) * strength, y: (y / length) * strength };
}

/** The move of a thumb (x, y) pixels from the stick's middle; `scale` sizes the stick (STICK_SCALE). */
export const stickMove = (x: number, y: number, scale = 1): Vec =>
  ramp(x, y, { dead: CONTROLS.stick.dead, full: CONTROLS.stick.full * scale });

/** The move towards a place (x, y) world units from the creature. */
export const aimMove = (x: number, y: number): Vec => ramp(x, y, CONTROLS.aim);

/** The swimming keys by `event.code`: their place on the keyboard, whatever its layout prints there. */
const KEYS: Readonly<Record<string, Vec>> = {
  KeyW: { x: 0, y: -1 },
  ArrowUp: { x: 0, y: -1 },
  KeyS: { x: 0, y: 1 },
  ArrowDown: { x: 0, y: 1 },
  KeyA: { x: -1, y: 0 },
  ArrowLeft: { x: -1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};
export const PAUSE_KEY = 'Escape';

export const isSwimKey = (code: string): boolean => Object.hasOwn(KEYS, code);

/** The move of the keys held: eight directions; opposite keys cancel, two keys for one way count once. */
export function keysMove(held: Iterable<string>): Vec {
  let [up, down, left, right] = [0, 0, 0, 0];
  for (const code of held) {
    const way = KEYS[code];
    if (!way) continue;
    if (way.y < 0) up = 1;
    if (way.y > 0) down = 1;
    if (way.x < 0) left = 1;
    if (way.x > 0) right = 1;
  }
  const x = right - left;
  const y = down - up;
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
}
