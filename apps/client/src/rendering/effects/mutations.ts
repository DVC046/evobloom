// The mutations' effects (docs/game/compendium/effects.md#mutations-fx_pulse-fx_spore_cloud-camouflage): the pulse
// charging and going off, the soft glow of a heal, a synergy's flare, a burst's wake and the charge it leaves. Plain
// numbers like show.ts, whose table they join. Camouflage is no effect here: the skin's veil (veil.ts).
import { clamp, TAU } from '@eb/shared';
import { SCENE } from '../palette';
import { MIDDLE, out, smooth, spread } from './ease';
import type { Draw, Playing } from './show';
import type { Sprites } from './sprites';

/** How long each lasts when its event does not tell, and its priority (show.ts#EFFECTS). */
export const MUTATION_EFFECTS = {
  // As long as the pulse charges (the event's steps): it ends when the pulse goes off.
  fx_pulse_charge: { seconds: 0.5, priority: 4 },
  fx_pulse: { seconds: 0.45, priority: 4 },
  fx_heal: { seconds: 0.5, priority: 6 },
  fx_synergy: { seconds: 1, priority: 3 },
  // As long as the burst (its steps) and then `WAKE_FADE`.
  fx_burst: { seconds: 0.5, priority: 6 },
  // As long as the charge lies (the event's steps): it ends when it goes off.
  fx_charge: { seconds: 2, priority: 5 },
  fx_discharge: { seconds: 0.35, priority: 5 },
} as const;
export type MutationEffectId = keyof typeof MUTATION_EFFECTS;

/** Starting one stops another: the charging when the pulse goes off, a charge (the nearest) when it does. */
export const MUTATION_ENDS: Partial<Record<string, { id: MutationEffectId; nearest: boolean }>> = {
  fx_pulse: { id: 'fx_pulse_charge', nearest: false },
  fx_discharge: { id: 'fx_charge', nearest: true },
};

/** Seconds a wake takes to fade once its burst is over. */
export const WAKE_FADE = 0.3;
/** The pulse's ring reaches its radius in 6 steps of its 0.45 s. */
const PULSE_OUT = 6 / 60 / MUTATION_EFFECTS.fx_pulse.seconds;

/** A crooked line of three short pieces from (x, z) out along `angle` by `length`, at height `y`. */
function zigzag(
  to: Sprites,
  x: number,
  y: number,
  z: number,
  angle: number,
  length: number,
  color: number,
  alpha: number,
): void {
  const along = [0.15, 0.42, 0.7, 1];
  const side = [0, 0.14, -0.14, 0];
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = 0; i < 3; i++) {
    const [a0, a1] = [along[i] as number, along[i + 1] as number];
    const [s0, s1] = [side[i] as number, side[i + 1] as number];
    const x0 = x + (cos * a0 - sin * s0) * length;
    const z0 = z + (sin * a0 + cos * s0) * length;
    const x1 = x + (cos * a1 - sin * s1) * length;
    const z1 = z + (sin * a1 + cos * s1) * length;
    const piece = Math.hypot(x1 - x0, z1 - z0);
    to.streak(
      (x0 + x1) / 2,
      y,
      (z0 + z1) / 2,
      Math.atan2(z1 - z0, x1 - x0),
      piece * 1.15,
      0.09,
      color,
      alpha,
    );
  }
}

/** Its age in seconds, for what breathes on its own time. */
const ageOf = (p: Playing, t: number) => t * p.seconds;

export const MUTATION_DRAW: Record<MutationEffectId, Draw> = {
  /** The core's glow grows and the pulse's reach shows faintly round the creature as it charges. */
  fx_pulse_charge(p, t, to, c, still) {
    const middle = c.radius * MIDDLE;
    const grow = smooth(t);
    to.ring(c.x, c.z, p.radius, 0.08, SCENE.energy, 0.12 + 0.3 * grow);
    to.disc(c.x, middle, c.z, c.radius * (still ? 1 : 0.45 + 0.55 * grow), SCENE.energy, 0.2 + 0.5 * grow);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + (still ? 0 : ageOf(p, t) * 9);
      const r = c.radius * 0.95;
      to.disc(
        c.x + Math.cos(a) * r,
        middle,
        c.z + Math.sin(a) * r,
        0.05 + 0.04 * c.radius,
        SCENE.energy,
        grow,
      );
    }
  },

  /** A ring out to the pulse's radius in 6 steps, with three crooked lines of light, then fading. */
  fx_pulse(p, t, to, _c, still) {
    const r = p.radius * (still ? 1 : out(clamp(t / PULSE_OUT, 0, 1)));
    to.ring(p.x, p.z, r, 0.14, SCENE.energy, 0.95 * (1 - t * t));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + spread(i + 2) * 1.2;
      zigzag(to, p.x, 0.35, p.z, a, r, SCENE.energy, (1 - t) * 0.9);
    }
  },

  /** A soft green glow over the body, and three motes rising from it. */
  fx_heal(_p, t, to, c, still) {
    const middle = c.radius * MIDDLE;
    const shine = Math.sin(Math.PI * t);
    to.disc(c.x, middle, c.z, c.radius * 1.35, SCENE.glowBio, 0.35 * shine);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + spread(i) * 2;
      const r = c.radius * 0.5;
      const y = middle + (still ? 0.2 : out(t) * (0.4 + 0.3 * spread(i + 4)) * (0.6 + c.radius));
      to.disc(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r, 0.06 + 0.04 * c.radius, SCENE.glowBio, shine);
    }
  },

  /** Two rings in the two mutations' colours and eight rays between them: two parts became more. */
  fx_synergy(p, t, to, c, still) {
    const middle = c.radius * MIDDLE;
    for (const [k, color] of [p.color, p.tint].entries()) {
      const own = clamp((t - k * 0.15) / 0.85, 0, 1);
      const r = c.radius * (still ? 2 : 1 + 1.6 * out(own));
      to.ring(c.x, c.z, r, 0.18, color, 0.9 * (1 - own));
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + (still ? 0 : t * 0.8);
      const r = c.radius * (still ? 1.6 : 1.1 + 1.2 * out(t));
      const length = 0.15 + 0.35 * c.radius * (still ? 1 : Math.sin(Math.PI * t));
      const color = i % 2 === 0 ? p.color : p.tint;
      to.streak(c.x + Math.cos(a) * r, middle, c.z + Math.sin(a) * r, a, length, 0.1, color, 1 - t * t);
    }
  },

  /** Discs from where the burst began to the creature, the oldest faint; the tail catches up as it fades. */
  fx_burst(p, t, to, c, still) {
    const fade = clamp((p.seconds - ageOf(p, t)) / WAKE_FADE, 0, 1);
    if (still) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * TAU;
        const r = 0.15 + 0.2 * c.radius;
        to.disc(
          p.x + Math.cos(a) * r,
          0.3,
          p.z + Math.sin(a) * r,
          0.1 + 0.08 * c.radius,
          p.color,
          0.6 * fade,
        );
      }
      return;
    }
    const dx = c.x - p.x;
    const dz = c.z - p.z;
    // Behind the body, not under it.
    const far = Math.hypot(dx, dz);
    const end = far > 0 ? Math.max(0, 1 - c.radius / far) : 0;
    const tail = end * smooth(t);
    for (let i = 0; i < 8; i++) {
      const f = tail + (end - tail) * (i / 7);
      const size = (0.08 + 0.14 * c.radius) * (0.5 + 0.5 * (i / 7));
      const alpha = 0.7 * fade * (0.3 + 0.7 * (i / 7));
      to.disc(p.x + dx * f, c.radius * 0.45, p.z + dz * f, size, p.color, alpha);
    }
  },

  /** A small spark and the ring of its reach, breathing where the burst left it; it fades at its end. */
  fx_charge(p, t, to, _c, still) {
    const breath = still ? 0.5 : 0.5 + 0.5 * Math.sin(ageOf(p, t) * 7);
    const fade = clamp((1 - t) / 0.2, 0, 1) * clamp(ageOf(p, t) / 0.15, 0, 1);
    to.ring(p.x, p.z, p.radius, 0.1, SCENE.energy, (0.2 + 0.15 * breath) * fade);
    to.disc(p.x, 0.3, p.z, 0.1 + 0.04 * breath, SCENE.energy, (0.6 + 0.3 * breath) * fade);
  },

  /** The charge goes off: a ring out past its reach and three crooked lines. */
  fx_discharge(p, t, to, _c, still) {
    const r = p.radius * (still ? 1.2 : 0.4 + 0.8 * out(t));
    to.ring(p.x, p.z, r, 0.16, SCENE.energy, 0.95 * (1 - t));
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + spread(i + 5) * 1.5;
      zigzag(to, p.x, 0.3, p.z, a, r, SCENE.energy, (1 - t * t) * 0.9);
    }
  },
};
