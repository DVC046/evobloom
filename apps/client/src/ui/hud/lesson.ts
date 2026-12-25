// A lesson on screen (docs/systems/lessons.md#on-screen): its line for the device used last, and the place in the
// pool that is marked while it shows. What lies in the HUD itself is lit by hud.css.
import { mayEat, type World } from '@eb/game-core';
import type { HintDevice, Lesson } from '@eb/shared/schemas';
import { warningIn } from '../../rendering/effects/cues';
import { isInside } from './edge';
import type { Sight } from './projection';

/** The text key of its line. */
export function lineOf({ text, devices }: Lesson, device: HintDevice): string {
  return devices?.[device] ?? text;
}

/** Four corners round what the line is about, in px. */
export interface Mark {
  /** Another target is another key: the corners jump there. */
  readonly key: string;
  readonly x: number;
  readonly y: number;
  /** From its middle to its edge. */
  readonly half: number;
}

interface Target {
  readonly key: string;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

function* targetsOf(world: World, lights: Lesson['lights']): Generator<Target> {
  const { creature: c, food, organisms } = world;
  const warning = warningIn(world);
  if (lights === 'move' || lights === 'size') yield { key: 'creature', x: c.x, y: c.y, radius: c.radius };
  if (lights === 'food') {
    for (const [i, kind] of food.kinds.entries()) {
      if (food.left[i] === 0 || !mayEat(c, kind)) continue;
      yield { key: `food:${i}`, x: food.x[i] as number, y: food.y[i] as number, radius: kind.radius };
    }
  }
  for (const o of organisms) {
    const about =
      lights === 'warning' ? warning(o.who) !== null : lights === 'food' && o.health > 0 && mayEat(c, o);
    if (about) yield { key: `organism:${o.who}`, x: o.x, y: o.y, radius: o.radius };
  }
}

/** The nearest thing in view that a lesson about `lights` is about; null when it is a part of the HUD, or out of view. */
export function markOf(world: World, sight: Sight, lights: Lesson['lights']): Mark | null {
  const { creature: c, ended, offer } = world;
  if (ended !== null || offer !== null) return null;
  let nearest: Mark | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (const { key, x, y, radius } of targetsOf(world, lights)) {
    const far = (x - c.x) ** 2 + (y - c.y) ** 2;
    if (far >= least) continue;
    const at = sight.place(x, y, radius);
    if (!isInside(sight.window, at)) continue;
    least = far;
    const half = Math.abs(sight.place(x + radius, y, radius).x - at.x);
    nearest = { key, x: Math.round(at.x), y: Math.round(at.y), half: Math.round(half) };
  }
  return nearest;
}
