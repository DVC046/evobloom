// The result's stage as data (docs/systems/pool-scene.md#the-result-stage): where the creature and the Genesis Node
// stand, what the camera holds, and the motes a lost creature dissolves into. No three here, so it is tested
// without a renderer.
import { Rng, TAU } from '@eb/shared';

export type Outcome = 'goal' | 'died' | 'quit';

/** The silt's radius round the creature, in u. */
export const FLOOR = 14;
/** Where the awake Node stands, behind the creature and a little aside, and its scale. */
export const NODE = { x: 0.9, z: -2.9, scale: 0.9 } as const;
/** The Node's model: 3 u wide, 1.8 high (docs/game/compendium/pool.md#genesis-node). */
const NODE_WIDTH = 3;
const NODE_HEIGHT = 1.8;
/** The camera's pitch over the stage, lower than the game's 60°: a portrait more than a map. */
export const PITCH = (28 * Math.PI) / 180;
/** The creature turns this many radians a second. */
export const TURN = 0.35;
/** Seconds a mote takes from the body to gone; the motes and how high they rise, in radii. */
export const MOTE_SECONDS = 3.4;
export const MOTES = 22;
const MOTE_RISE = 2.6;

export interface Sphere {
  x: number;
  y: number;
  z: number;
  r: number;
}

/** The smallest sphere round two. */
export function around(a: Sphere, b: Sphere): Sphere {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dy, dz);
  if (d + b.r <= a.r) return a;
  if (d + a.r <= b.r) return b;
  const r = (d + a.r + b.r) / 2;
  const k = (r - a.r) / d;
  return { x: a.x + dx * k, y: a.y + dy * k, z: a.z + dz * k, r };
}

/** What the camera holds: the creature of `radius` on the silt, with the motes over it or the Node behind it. */
export function heldOf(outcome: Outcome, radius: number): Sphere {
  const creature = { x: 0, y: radius, z: 0, r: radius * 1.8 };
  if (outcome === 'died') return around(creature, { x: 0, y: radius * 2.4, z: 0, r: radius * 1.6 });
  if (outcome !== 'goal') return creature;
  const { x, z, scale } = NODE;
  const node = { x, y: (NODE_HEIGHT * scale) / 2, z, r: (Math.hypot(NODE_WIDTH, NODE_HEIGHT) * scale) / 2 };
  return around(creature, node);
}

/** How far the camera stands from the sphere's centre to hold it whole, with `fov` the vertical field in degrees. */
export function distanceOf(held: Sphere, aspect: number, fov: number): number {
  const vertical = (fov * Math.PI) / 360;
  const horizontal = Math.atan(Math.tan(vertical) * aspect);
  return held.r / Math.sin(Math.min(vertical, horizontal));
}

export interface Mote {
  /** Where round the body it rises, radians, and how far out, a share of the radius. */
  angle: number;
  out: number;
  /** Its start along the loop, 0 to 1, and its size in radii. */
  phase: number;
  size: number;
}

/** The motes a lost creature gives off, the same every time. */
export function dissolveMotes(): Mote[] {
  const rng = new Rng('stage').fork('motes');
  return Array.from({ length: MOTES }, () => ({
    angle: rng.next() * TAU,
    out: 0.3 + rng.next() * 0.7,
    phase: rng.next(),
    size: 0.07 + rng.next() * 0.07,
  }));
}

export interface MotePlace {
  x: number;
  y: number;
  z: number;
  /** Its scale: 0 when gone. */
  s: number;
}

/** A mote at `seconds`: it leaves the body, spirals up and shrinks away, then starts again. */
export function moteAt(m: Mote, seconds: number, radius: number, out: MotePlace): MotePlace {
  const turn = seconds / MOTE_SECONDS + m.phase;
  const u = turn - Math.floor(turn);
  const angle = m.angle + u * 1.4;
  const r = radius * m.out * (1 - 0.4 * u);
  out.x = Math.cos(angle) * r;
  out.z = Math.sin(angle) * r;
  out.y = radius * (0.6 + u * MOTE_RISE);
  // In fast, out slowly.
  out.s = radius * m.size * Math.min(1, u * 8) * (1 - u);
  return out;
}
