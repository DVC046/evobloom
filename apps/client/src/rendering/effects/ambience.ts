// The ambience (docs/game/compendium/effects.md#ambience): what drifts in the water all the time. Motes fixed in
// the water round the camera, a wake behind a creature swimming fast, bubbles from the vents in view. They are
// written into the effects' batch after the effects, so they cost no draw call of their own. Plain numbers.
import { TAU } from '@eb/shared';
import { SCENE } from '../palette';
import { spread } from './ease';
import type { Target } from './show';
import type { Sprites } from './sprites';

/** The motes: how many, and the square of water they fill round the camera (u). */
export const MOTES = 200;
const MOTE_WINDOW = 24;
/** The wake: its three discs. */
const WAKE = 3;
/** Bubbles: the vents within `BUBBLE_REACH` (u) of the camera, up to `BUBBLE_VENTS`, two bubbles each. */
const BUBBLE_VENTS = 20;
const BUBBLE_REACH = 14;

/** Sprites the ambience can write in one frame. */
export const AMBIENT_SPRITES = MOTES + WAKE + 2 * BUBBLE_VENTS;

/** A vent: where bubbles rise from, and its phase (0 to 1). */
export interface Vent {
  x: number;
  z: number;
  look: number;
}

/** An offset `d` wrapped onto a square of side `size`, the shorter way round: -size/2 to size/2. */
const wrapped = (d: number, size: number) => ((((d + size / 2) % size) + size) % size) - size / 2;

export class Ambience {
  private clock = 0;
  private readonly vents: readonly Vent[];

  constructor(vents: readonly Vent[]) {
    this.vents = vents;
  }

  /** Moves the ambience on by `seconds`; 0 while the run is paused. */
  advance(seconds: number): void {
    this.clock += seconds;
  }

  /** Writes what drifts now into `to`, after the effects. `still` is reduced motion: everything holds its place. */
  write(to: Sprites, c: Target, still: boolean): void {
    const t = still ? 0 : this.clock;
    this.motes(to, c, t, still);
    this.wake(to, c);
    this.bubbles(to, c, t);
  }

  /** Motes fixed in the water: a world square round the camera, each drifting a little where it is. */
  private motes(to: Sprites, c: Target, t: number, still: boolean): void {
    for (let i = 0; i < MOTES; i++) {
      const bx = spread(i * 13 + 1) * MOTE_WINDOW + Math.sin(t * 0.1 + i) * 0.5;
      const bz = spread(i * 17 + 2) * MOTE_WINDOW + Math.cos(t * 0.1 + i * 3) * 0.5;
      const x = c.x + wrapped(bx - c.x, MOTE_WINDOW);
      const z = c.z + wrapped(bz - c.z, MOTE_WINDOW);
      const y = 0.5 + spread(i * 5 + 3) * 2.5 + 0.2 * Math.sin(t * 0.7 + i);
      to.disc(x, y, z, 0.03 + 0.03 * spread(i * 11 + 4), SCENE.surface, still ? 0.12 : 0.25);
    }
  }

  /** Three fading discs behind a creature that swims above 80 % of its top speed. */
  private wake(to: Sprites, c: Target): void {
    const vx = c.vx ?? 0;
    const vz = c.vz ?? 0;
    const speed = Math.hypot(vx, vz);
    if (!c.top || speed < 0.8 * c.top) return;
    const bx = -vx / speed;
    const bz = -vz / speed;
    for (let k = 1; k <= WAKE; k++) {
      const back = c.radius * 0.7 * k;
      to.disc(
        c.x + bx * back,
        0.25,
        c.z + bz * back,
        c.radius * 0.35 * (1 - 0.2 * (k - 1)),
        SCENE.surface,
        0.5 - 0.12 * k,
      );
    }
  }

  /** Two bubbles per vent in view, rising in turn and thinning out at the top. */
  private bubbles(to: Sprites, c: Target, t: number): void {
    let shown = 0;
    for (const v of this.vents) {
      if (shown >= BUBBLE_VENTS) break;
      if (Math.hypot(v.x - c.x, v.z - c.z) > BUBBLE_REACH) continue;
      shown++;
      for (let j = 0; j < 2; j++) {
        const ph = (t * 0.3 + v.look + j * 0.5) % 1;
        const x = v.x + Math.sin(ph * 6 + v.look * TAU) * 0.08;
        to.disc(x, 0.3 + ph * 3, v.z, 0.06 + 0.03 * v.look, SCENE.surface, 0.45 * (1 - ph));
      }
    }
  }
}
