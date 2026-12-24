// The rock block (docs/game/compendium/pool.md#rock-block): a lumpy boulder on a dark foot. The foot covers
// its whole cell, so between two neighbours the eye finds dark rock and never the silt behind them.
import { defineAsset, icosphere, PolyMesh, type Vec3 } from '@eb/assetkit';

const HEIGHT = 1.2;
const HALF = 0.5;
/** How far the boulder's round outline is pushed towards the square of its cell. */
const SQUARE = 0.8;
const WEAR = 0.05;
/** The boulder's widest point: low, so that it sits in its foot and does not stand on it. */
const BELLY = 0.4;
/** The foot's walls stand upright to here, above the silt's highest swell (0.08), and only then lean in. */
const UPRIGHT = 0.1;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The cell's outline from corner to corner, counter-clockwise seen from below. */
const RING: readonly (readonly [number, number])[] = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
];

export const rockBlock = defineAsset({
  id: 'rock_block',
  category: 'terrain',
  size: [1, HEIGHT, 1],
  slots: ['rock', 'rock_dark'],
  variants: ['a', 'b', 'c', 'd'],
  build({ m, rng, variant }) {
    const wear = rng.fork('foot');
    const n = RING.length;
    const foot = new PolyMesh(
      [
        ...RING.map(([x, z]): Vec3 => [x * HALF, 0, z * HALF]),
        ...RING.map(([x, z]): Vec3 => [x * HALF, UPRIGHT, z * HALF]),
        ...RING.map(([x, z]): Vec3 => {
          const inset = HALF - wear.range(0.01, 0.07);
          return [x * inset, wear.range(0.14, 0.3), z * inset];
        }),
      ],
      [
        RING.map((_, i) => i),
        RING.map((_, i) => 3 * n - 1 - i),
        ...[0, n].flatMap((row) =>
          RING.map((_, i) => [row + i, row + n + i, row + n + ((i + 1) % n), row + ((i + 1) % n)]),
        ),
      ],
    );
    m.part(foot, { slot: 'rock_dark' });

    const reach = HALF - WEAR;
    const boulder = icosphere(1)
      .map(([x, y, z]) => {
        const far = Math.max(Math.abs(x), Math.abs(z));
        const push = far > 0 ? 1 + SQUARE * (Math.sqrt(x * x + z * z) / far - 1) : 1;
        return [x * push * reach, BELLY + y * (y > 0 ? HEIGHT - WEAR - BELLY : BELLY), z * push * reach];
      })
      .jitter(rng.fork('lumps'), WEAR)
      // The look `d` is split: one shoulder stands half as high as the other.
      .map(([x, y, z]) => [x, variant === 'd' && x > 0.05 && y > BELLY ? BELLY + (y - BELLY) * 0.35 : y, z])
      // Inside its cell, and its underside inside the foot.
      .map(([x, y, z]) => [clamp(x, -HALF, HALF), clamp(y, 0.05, HEIGHT), clamp(z, -HALF, HALF)]);
    m.part(boulder, { slot: 'rock' });
  },
});
