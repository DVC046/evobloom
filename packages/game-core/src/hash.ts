// The world's fingerprint (docs/systems/simulation.md#hashing). Equal runs give equal hashes on every
// engine: numbers are hashed by their IEEE-754 bits in a fixed byte order, so floats count exactly and
// nothing is rounded away. Two FNV-1a lanes with different seeds give 64 bits, as `hashValue` does. Not
// cryptographic: it detects difference, it does not resist forgery.
import type { Grown } from './effects/stats';
import { hashDirector } from './events/state';
import { packFrame } from './input';
import { hashOrganisms } from './organisms/organism';
import type { World } from './world';

const PRIME = 0x01000193;
const scratch = new DataView(new ArrayBuffer(8));

/** An incremental hash of numbers and strings. `digest()` reads it without ending it. */
export class Hasher {
  private a = 0x811c9dc5;
  private b = 0x9e3779b9;

  private byte(value: number): void {
    this.a = Math.imul(this.a ^ value, PRIME) >>> 0;
    this.b = Math.imul(this.b ^ value, PRIME) >>> 0;
  }

  /** An unsigned 32-bit integer, low byte first. */
  u32(value: number): this {
    const v = value >>> 0;
    this.byte(v & 0xff);
    this.byte((v >>> 8) & 0xff);
    this.byte((v >>> 16) & 0xff);
    this.byte(v >>> 24);
    return this;
  }

  /** Any number by its 64 bits; −0 counts as 0 and every NaN as one NaN. */
  num(value: number): this {
    if (Number.isNaN(value)) return this.u32(0).u32(0x7ff80000);
    scratch.setFloat64(0, value === 0 ? 0 : value, true);
    return this.u32(scratch.getUint32(0, true)).u32(scratch.getUint32(4, true));
  }

  /** A string: its length, then its UTF-16 code units. */
  str(value: string): this {
    this.u32(value.length);
    for (let i = 0; i < value.length; i++) {
      const c = value.charCodeAt(i);
      this.byte(c & 0xff);
      this.byte(c >>> 8);
    }
    return this;
  }

  /** A list of numbers: its length, then each. */
  nums(values: ArrayLike<number>): this {
    this.u32(values.length);
    for (let i = 0; i < values.length; i++) this.num(values[i] as number);
    return this;
  }

  /** 16 hex characters. */
  digest(): string {
    return this.a.toString(16).padStart(8, '0') + this.b.toString(16).padStart(8, '0');
  }
}

function hashGrown(h: Hasher, list: readonly Grown[]): void {
  h.u32(list.length);
  for (const { mutation, rank } of list) h.str(mutation.id).u32(rank);
}

/**
 * The world's state as 16 hex characters. Every part of the state that a later step reads is hashed here
 * in a fixed order; a system that adds state adds its line. The step's events are output, not state, and
 * are left out; a random stream's draws show in the state they shape.
 */
export function hashWorld(world: World): string {
  const h = new Hasher().str('world').str(world.origin).u32(world.step);
  h.u32(packFrame(world.input)).u32(world.pressed);
  h.str(world.trail.digest());
  const c = world.creature;
  h.nums([c.x, c.y, c.vx, c.vy, c.facing, c.health, c.sizeClass, c.module, c.biomass, c.energy]);
  h.u32(c.safeUntil).num(c.heading).u32(c.burstUntil).u32(c.burstReady);
  h.u32(c.pulseAt).u32(c.revealUntil).num(c.detection);
  hashGrown(h, c.mutations);
  h.u32(c.synergies.length);
  for (const { id } of c.synergies) h.str(id);
  h.u32(c.charges.length);
  for (const { x, y, until } of c.charges) h.num(x).num(y).u32(until);
  h.u32(world.evolutions)
    .u32(world.pity)
    .u32(world.rerolled)
    .str(world.bias ?? '');
  hashGrown(h, world.offer ?? []);
  const { x, y, left, ready } = world.food;
  h.nums(x).nums(y).nums(left).nums(ready);
  hashOrganisms(h, world.organisms);
  hashDirector(h, world.director);
  h.u32(world.objective.done).u32(world.objective.held);
  h.str(world.ended ?? '');
  return h.digest();
}
