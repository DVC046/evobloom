// The feedback effects (docs/game/compendium/effects.md) as numbers: what is playing now, and the sprites it
// makes each frame. A fixed set of places, nothing allocated while playing. It decides nothing about the game.
import { clamp, TAU } from '@eb/shared';
import { SCENE } from '../palette';
import { MIDDLE, out, smooth, spread } from './ease';
import { MUTATION_DRAW, MUTATION_EFFECTS, MUTATION_ENDS } from './mutations';
import { PATTERN, type Sprites } from './sprites';

/** How long each lasts in seconds, and its priority (1 first): with every place taken, the last gives way. */
export const EFFECTS = {
  fx_feed: { seconds: 0.25, priority: 1 },
  fx_absorb: { seconds: 0.35, priority: 1 },
  fx_grow: { seconds: 0.5, priority: 2 },
  fx_mutation: { seconds: 0.9, priority: 3 },
  fx_energy: { seconds: 0.3, priority: 4 },
  fx_hurt: { seconds: 0.35, priority: 5 },
  // As long as the attack warns: `seconds` is only its fade once that is over.
  fx_warn: { seconds: 0.15, priority: 0 },
  fx_dissolve: { seconds: 1, priority: 6 },
  fx_spore_cloud: { seconds: 2, priority: 6 },
  fx_discovery: { seconds: 1.2, priority: 3 },
  // An event's tint: as long as it warns, then as long as it lasts (`held`, the second part).
  fx_event: { seconds: 2, priority: 7 },
  ...MUTATION_EFFECTS,
} as const;
export type EffectId = keyof typeof EFFECTS;
export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];

/** What is drawn over what: an event's tint under all, what hurts over all; the rest between, by default. */
const LAYERS = 3;
const LAYER: Partial<Record<EffectId, number>> = { fx_event: 0, fx_spore_cloud: 2, fx_warn: 2 };

/** Effects at once, and the most sprites one of them makes. */
export const PLACES = 24;
export const MOST_SPRITES = 13;

/** Where an effect happens and what it needs to know; what is left out is 0. */
export interface Cue {
  /** On the floor, in u: z is the simulation's y. */
  x: number;
  z: number;
  /** The radius of what it happens to, in u. */
  radius?: number;
  /** Radians in the simulation's sense: away from a hit, along a lunge. */
  angle?: number;
  /** `fx_warn`: how far the lunge goes, and who warns. */
  reach?: number;
  who?: number;
  /** `fx_mutation`: the family's colour; `fx_synergy` has its two mutations' (`tint` the second). */
  color?: number;
  tint?: number;
  /** How long it plays when the event tells (a charge, a burst); otherwise its line in `EFFECTS`. */
  seconds?: number;
  /** `fx_event`: the event has begun (its warning was shown): it holds at full strength, then fades. */
  held?: boolean;
  /** `fx_event`: its kind's mark when the player asks for patterns (sprites.ts#PATTERN). */
  pattern?: number;
}

/** The creature as it is drawn: what is absorbed flies to it wherever it swims. */
export interface Target {
  x: number;
  z: number;
  radius: number;
  /** Its velocity in u per second and its top speed: what the wake follows (ambience.ts). */
  vx?: number;
  vz?: number;
  top?: number;
}

/** How far a warning is, 0 to 1, or null when it is over or was broken off. */
export type WarningOf = (who: number) => number | null;

export interface Playing extends Required<Cue> {
  id: EffectId | null;
  age: number;
  /** `fx_warn`: the last fill seen, and whether it fades. */
  fill: number;
  over: boolean;
}

export class EffectShow {
  private readonly places: Playing[] = Array.from({ length: PLACES }, () => ({
    ...{ id: null, age: 0, fill: 0, over: false },
    ...{
      x: 0,
      z: 0,
      radius: 0,
      angle: 0,
      reach: 0,
      who: 0,
      color: 0,
      tint: 0,
      seconds: 1,
      held: false,
      pattern: 0,
    },
  }));
  /** Effects playing now. */
  live = 0;

  /** Starts one; false when every place is taken by something that matters more. */
  start(id: EffectId, cue: Cue): boolean {
    const ends = MUTATION_ENDS[id];
    if (ends) this.end(ends.id, ends.nearest ? cue : null);
    const place = this.free(EFFECTS[id].priority);
    if (!place) return false;
    if (place.id === null) this.live++;
    const {
      x,
      z,
      radius = 0,
      angle = 0,
      reach = 0,
      who = 0,
      color = 0,
      tint = 0,
      held = false,
      pattern = 0,
    } = cue;
    const seconds = cue.seconds ?? EFFECTS[id].seconds;
    Object.assign(place, {
      id,
      age: 0,
      fill: 0,
      over: false,
      x,
      z,
      radius,
      angle,
      reach,
      who,
      color,
      tint,
      held,
      pattern,
    });
    place.seconds = seconds;
    return true;
  }

  /** Stops one playing `id`: the nearest to `at`, or any. */
  private end(id: EffectId, at: Cue | null): void {
    let found: Playing | null = null;
    let best = Number.POSITIVE_INFINITY;
    for (const p of this.places) {
      if (p.id !== id) continue;
      const far = at ? Math.hypot(p.x - at.x, p.z - at.z) : 0;
      if (far < best) [found, best] = [p, far];
    }
    if (!found) return;
    found.id = null;
    this.live--;
  }

  private free(priority: number): Playing | null {
    let last: Playing | null = null;
    for (const p of this.places) {
      if (p.id === null) return p;
      if (EFFECTS[p.id].priority < priority) continue;
      const behind = last?.id ? EFFECTS[p.id].priority - EFFECTS[last.id].priority : 1;
      if (behind > 0 || (behind === 0 && last && p.age > last.age)) last = p;
    }
    return last;
  }

  /** Moves everything on by `seconds`; 0 while the run is paused. */
  advance(seconds: number, warning: WarningOf): void {
    for (const p of this.places) {
      if (p.id === null) continue;
      if (p.id === 'fx_warn' && !p.over) {
        const fill = warning(p.who);
        if (fill === null) p.over = true;
        else p.fill = clamp(fill, 0, 1);
        continue;
      }
      p.age += seconds;
      if (p.age < p.seconds) continue;
      p.id = null;
      this.live--;
    }
  }

  /** Writes what plays now into `to`. `still` is reduced motion: everything fades in its place. */
  draw(to: Sprites, creature: Target, still: boolean): void {
    to.clear();
    for (let layer = 0; layer < LAYERS; layer++)
      for (const p of this.places) {
        if (p.id === null || (LAYER[p.id] ?? 1) !== layer) continue;
        DRAW[p.id](p, clamp(p.age / p.seconds, 0, 1), to, creature, still);
      }
  }
}

export type Draw = (p: Playing, t: number, to: Sprites, creature: Target, still: boolean) => void;

const DRAW: Record<EffectId, Draw> = {
  /** Six discs of life that shrink into the creature. */
  fx_feed(_p, t, to, c, still) {
    const go = still ? 0 : t * t;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const x = _p.x + Math.cos(a) * 0.22;
      const z = _p.z + Math.sin(a) * 0.22;
      const y = 0.25 + (c.radius * MIDDLE - 0.25) * go;
      to.disc(x + (c.x - x) * go, y, z + (c.z - z) * go, 0.13 * (1 - 0.7 * t), SCENE.glowBio, 1 - t * t);
    }
  },

  /** The same, drawn out into thin lines on their way in, one after the other. */
  fx_absorb(p, t, to, c, still) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      const x = p.x + Math.cos(a) * 0.3;
      const z = p.z + Math.sin(a) * 0.3;
      const own = clamp((t - spread(i) * 0.3) / 0.7, 0, 1);
      const go = still ? 0 : own * own;
      const dx = c.x - x;
      const dz = c.z - z;
      const length = still ? 0.16 : 0.16 + Math.hypot(dx, dz) * 0.8 * go * (1 - go) * 2;
      const y = 0.25 + (c.radius * MIDDLE - 0.25) * go;
      const at = Math.atan2(dz, dx);
      to.streak(x + dx * go, y, z + dz * go, at, length, 0.12, SCENE.glowBio, 1 - own * own);
    }
  },

  /** A ring from the body out to twice its new radius. */
  fx_grow(p, t, to, c, still) {
    const r = p.radius * (still ? 2 : 1 + out(t));
    to.ring(c.x, c.z, r, 0.16, SCENE.glowBio, 0.9 * (1 - t));
  },

  /** Twelve motes of the family's colour rise in a column and fall back in, over a ring. */
  fx_mutation(p, t, to, c, still) {
    to.ring(c.x, c.z, c.radius * (still ? 1.6 : 1 + 0.9 * out(t)), 0.2, p.color, 0.9 * (1 - t));
    const up = still ? 0.7 : Math.sin(Math.PI * t);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + (still ? 0 : t * 2.5);
      const r = c.radius * (0.35 + 0.55 * spread(i));
      const y = c.radius * MIDDLE + up * (0.5 + 1.3 * spread(i * 5 + 1)) * (0.6 + c.radius);
      const shine = still ? 1 - t : 1 - t ** 4;
      to.disc(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r, 0.11 + 0.05 * c.radius, p.color, shine);
    }
  },

  /** A crooked spark of three pieces that jumps to the core and lights it. */
  fx_energy(p, t, to, c, still) {
    const head = still ? 1 : smooth(t);
    const dx = c.x - p.x;
    const dz = c.z - p.z;
    const far = Math.hypot(dx, dz);
    const along = Math.atan2(dz, dx);
    const middle = c.radius * MIDDLE;
    for (let i = 0; i < 3; i++) {
      const at = clamp(head - i * 0.16, 0, 1);
      const side = (i % 2 === 0 ? 1 : -1) * 0.1 * Math.sin(Math.PI * at);
      const x = p.x + dx * at - Math.sin(along) * side;
      const z = p.z + dz * at + Math.cos(along) * side;
      const turn = along + (i % 2 === 0 ? 0.6 : -0.6);
      const length = 0.2 + far * 0.2;
      to.streak(
        x,
        0.3 + (middle - 0.3) * at,
        z,
        turn,
        length,
        0.13,
        SCENE.energy,
        (1 - t * t) * (1 - i * 0.2),
      );
    }
    to.disc(c.x, middle, c.z, c.radius * 0.6, SCENE.energy, 0.7 * Math.sin(Math.PI * t));
  },

  /** Spores of a burst: twelve discs swell out to the cloud's radius and hang there as long as it lasts, its edge on the floor. */
  fx_spore_cloud(p, t, to, _c, still) {
    const r = p.radius * (still ? 1 : 0.2 + 0.8 * out(t));
    const fade = 1 - t ** 3;
    // It hurts to its edge until its end: the edge shows where, and fades only then.
    const edge = clamp((1 - t) / 0.08, 0, 1);
    to.lane(p.x, p.z, 0, p.radius, 0, 0, SCENE.danger, 0.8 * edge, PATTERN.net);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + (still ? 0 : t * 0.4);
      const e = (spread(i * 3 + 1) - 0.5) * Math.PI * 0.8;
      const x = p.x + Math.cos(a) * r * Math.cos(e);
      const y = p.radius * MIDDLE + Math.sin(e) * r;
      const z = p.z + Math.sin(a) * r * Math.cos(e);
      to.disc(x, y, z, 0.12 + 0.1 * p.radius * (0.5 + spread(i)), SCENE.spore, 0.55 * fade);
    }
  },

  /** A ring at the find and a star of five rays: a rare one (cues.ts). */
  fx_discovery(p, t, to, _c, still) {
    const r = (p.radius || 0.5) * (still ? 1.5 : 1 + 2 * out(t));
    to.ring(p.x, p.z, r, 0.12, SCENE.rare, 0.9 * (1 - t));
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      to.streak(p.x + (Math.cos(a) * r) / 2, 0.3, p.z + (Math.sin(a) * r) / 2, a, r, 0.08, SCENE.rare, 1 - t);
    }
  },

  /**
   * An event's tint over the water near where it is: it fades in while it warns, holds once it has begun and
   * fades out at its end. Its colour is the kind's (cues.ts).
   */
  fx_event(p, t, to, _c, still) {
    const on = p.held ? 1 : still ? 0.6 : smooth(t);
    const off = p.held ? 1 - smooth(clamp((t - 0.85) / 0.15, 0, 1)) : 1;
    const r = p.radius || 8;
    // Marked while it warns; begun, only the tint is left, and what it brought shows itself.
    const pattern = p.held ? PATTERN.none : p.pattern;
    to.streak(p.x, 0.14, p.z, 0, 2 * r, 2 * r, p.color, 0.2 * on * off, pattern);
  },

  /** Four small discs fly off, away from the hit. */
  fx_hurt(p, t, to, _c, still) {
    const go = still ? 0.4 : out(t);
    for (let i = 0; i < 4; i++) {
      const a = p.angle + (i - 1.5) * 0.45;
      const r = p.radius * (0.8 + 1.1 * go * (0.7 + 0.6 * spread(i + 1)));
      const size = 0.08 + 0.09 * p.radius;
      to.disc(p.x + Math.cos(a) * r, p.radius * MIDDLE, p.z + Math.sin(a) * r, size, SCENE.danger, 1 - t * t);
    }
  },

  /** The lane of the lunge on the floor, filling from its back until the jaw comes. */
  fx_warn(p, t, to) {
    // Without a reach it bursts where it is.
    const pattern = p.reach > 0 ? PATTERN.chevrons : PATTERN.rings;
    to.lane(p.x, p.z, p.angle, p.radius, p.reach, p.fill, SCENE.danger, 1 - t, pattern);
  },

  /** What is left of a body: its motes drift up and fade. */
  fx_dissolve(p, t, to, _c, still) {
    for (let i = 0; i < 10; i++) {
      const a = spread(i) * TAU;
      const r = p.radius * (0.2 + 0.9 * spread(i * 3 + 1)) * (still ? 1 : 1 + 0.4 * t);
      const y = p.radius * 0.5 + (still ? 0 : out(t) * (0.6 + 1.2 * spread(i * 7 + 2)));
      const size = 0.07 + 0.07 * p.radius;
      to.disc(p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r, size, SCENE.membrane, 0.9 * (1 - t));
    }
  },

  ...MUTATION_DRAW,
};
