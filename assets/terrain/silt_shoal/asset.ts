// The silt shoal (docs/game/compendium/pool.md#silt-shoal): one shallow cell, ripples of silt with a few pebbles.
// The ripples run along x and thin out toward its sides, so a bank of shoals has soft edges and one grain:
// never turn one.
import { defineAsset, icosphere, PolyMesh } from '@eb/assetkit';
import type { Rng } from '@eb/shared';

/** The highest crest: well above the floor's own swell (0.08), well under a creature. */
const HEIGHT = 0.18;
const RIPPLES = [-0.33, 0, 0.33];
const PEBBLES = 3;

/** One ripple along x: a crest that falls to the floor at both ends. */
function ripple(rng: Rng, z: number, height: number): PolyMesh {
  const west = -0.5 + rng.range(0, 0.08);
  const east = 0.5 - rng.range(0, 0.08);
  const [a, b] = [west + rng.range(0.2, 0.3), east - rng.range(0.2, 0.3)];
  const half = rng.range(0.13, 0.16);
  const bend = rng.range(-0.01, 0.01);
  return new PolyMesh(
    [
      [west, 0, z],
      [a, 0, z + half + bend],
      [b, 0, z + half - bend],
      [east, 0, z],
      [b, 0, z - half - bend],
      [a, 0, z - half + bend],
      [a, height, z + bend],
      [b, height, z - bend],
    ],
    [
      [0, 1, 6],
      [1, 2, 7],
      [1, 7, 6],
      [2, 3, 7],
      [3, 4, 7],
      [4, 5, 6],
      [4, 6, 7],
      [5, 0, 6],
    ],
  );
}

export const siltShoal = defineAsset({
  id: 'silt_shoal',
  category: 'terrain',
  size: [1, HEIGHT, 1],
  slots: ['silt', 'rock'],
  variants: ['a', 'b'],
  build({ m, rng }) {
    const swell = rng.fork('swell');
    for (const z of RIPPLES)
      m.part(ripple(swell, z, z === 0 ? HEIGHT : swell.range(HEIGHT * 0.75, HEIGHT)), { slot: 'silt' });

    const stones = rng.fork('pebbles');
    for (let i = 0; i < PEBBLES; i++) {
      const r = stones.range(0.05, 0.08);
      m.part(
        icosphere(1, 0)
          .map(([x, y, z]) => [x * r, y * 0.07, z * r])
          .translate([stones.range(-0.38, 0.38), 0.09, stones.range(-0.38, 0.38)]),
        { slot: 'rock' },
      );
    }
  },
});
