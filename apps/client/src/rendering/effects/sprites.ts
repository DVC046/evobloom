// The effects' one batch: flat shapes in typed arrays, drawn by Effects.tsx as a single instanced mesh, so
// any number of effects costs one draw call. Three shapes: a soft disc (stretched, it is a streak), a ring and
// the lane of a lunge. Each stands up to the camera or lies on the floor. Plain numbers, no three here.
import { PITCH_DEG } from '../camera/view';

/** What the fragment shader draws in a quad; the numbers travel to it (Effects.tsx). */
export const SHAPE = { disc: 0, ring: 1, lane: 2 } as const;

/**
 * The marks on a danger or a coming event when the player asks for patterns (docs/systems/settings.md): one each, so
 * that none is told by its colour alone. The shader draws them (Effects.tsx).
 */
export const PATTERN = {
  none: 0,
  /** A lunge: arrowheads along its way. */
  chevrons: 1,
  /** A swelling that will burst: rings round it. */
  rings: 2,
  /** A cloud that hurts: a net. */
  net: 3,
  /** The events: a migration, a bloom, a surge. */
  stripes: 4,
  dots: 5,
  waves: 6,
} as const;

const PITCH = (PITCH_DEG * Math.PI) / 180;
const SIN = Math.sin(PITCH);
const COS = Math.cos(PITCH);
/** Above the silt's swell. */
const FLOOR = 0.12;

const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export class Sprites {
  readonly capacity: number;
  /** Column-major 4 × 4 matrices, as an InstancedMesh takes them. */
  readonly matrices: Float32Array;
  /** Linear red, green, blue, and how much it hides. */
  readonly colors: Float32Array;
  /** The shape; its number (a ring's thickness as a share, a lane's fill 0 to 1); a lane's length by width; its pattern. */
  readonly shapes: Float32Array;
  count = 0;
  /** Whether patterns are drawn: the player's setting. */
  patterns = false;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.matrices = new Float32Array(capacity * 16);
    this.colors = new Float32Array(capacity * 4);
    this.shapes = new Float32Array(capacity * 4);
  }

  clear(): void {
    this.count = 0;
  }

  /** A soft disc of radius `r` facing the camera. */
  disc(x: number, y: number, z: number, r: number, color: number, alpha: number): void {
    const i = this.add(color, alpha, SHAPE.disc, 0, 1);
    if (i < 0) return;
    const d = 2 * r;
    this.place(i, d, 0, 0, 0, d * COS, -d * SIN, x, y, z);
  }

  /** A soft streak lying level: `length` along `angle` (radians, 0 is +x, a quarter +z), `width` across. */
  streak(
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    width: number,
    color: number,
    alpha: number,
    pattern: number = PATTERN.none,
  ): void {
    const i = this.add(color, alpha, SHAPE.disc, 0, 1, pattern);
    if (i >= 0) this.lay(i, x, y, z, angle, length, width);
  }

  /** A ring on the floor with its outer edge at `r`. */
  ring(x: number, z: number, r: number, thick: number, color: number, alpha: number): void {
    const i = this.add(color, alpha, SHAPE.ring, thick, 1);
    if (i >= 0) this.lay(i, x, FLOOR, z, 0, 2 * r, 2 * r);
  }

  /** The floor a circle of radius `r` passes over from (x, z) along `angle` by `reach`; `fill` from its back, 0 to 1. */
  lane(
    x: number,
    z: number,
    angle: number,
    r: number,
    reach: number,
    fill: number,
    color: number,
    alpha: number,
    pattern: number = PATTERN.none,
  ): void {
    const length = reach + 2 * r;
    const i = this.add(color, alpha, SHAPE.lane, fill, length / (2 * r), pattern);
    if (i < 0) return;
    const half = reach / 2;
    this.lay(i, x + Math.cos(angle) * half, FLOOR, z + Math.sin(angle) * half, angle, length, 2 * r);
  }

  /** The next free place, or -1 when there is none or nothing would show. */
  private add(
    color: number,
    alpha: number,
    shape: number,
    number: number,
    aspect: number,
    pattern: number = PATTERN.none,
  ): number {
    if (alpha <= 0 || this.count >= this.capacity) return -1;
    const i = this.count++;
    this.colors[i * 4] = linear(((color >> 16) & 255) / 255);
    this.colors[i * 4 + 1] = linear(((color >> 8) & 255) / 255);
    this.colors[i * 4 + 2] = linear((color & 255) / 255);
    this.colors[i * 4 + 3] = Math.min(1, alpha);
    this.shapes[i * 4] = shape;
    this.shapes[i * 4 + 1] = number;
    this.shapes[i * 4 + 2] = aspect;
    this.shapes[i * 4 + 3] = this.patterns ? pattern : PATTERN.none;
    return i;
  }

  /** On the floor, facing up: the quad's x along `angle`, its y across. */
  private lay(
    i: number,
    x: number,
    y: number,
    z: number,
    angle: number,
    length: number,
    width: number,
  ): void {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.place(i, c * length, 0, s * length, s * width, 0, -c * width, x, y, z);
  }

  /** The quad's two sides and its middle; it has no thickness, so its third axis only has to be there. */
  private place(
    i: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    x: number,
    y: number,
    z: number,
  ): void {
    const m = this.matrices;
    const o = i * 16;
    m[o] = ax;
    m[o + 1] = ay;
    m[o + 2] = az;
    m[o + 3] = 0;
    m[o + 4] = bx;
    m[o + 5] = by;
    m[o + 6] = bz;
    m[o + 7] = 0;
    m[o + 8] = 0;
    m[o + 9] = 1;
    m[o + 10] = 0;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
  }
}
