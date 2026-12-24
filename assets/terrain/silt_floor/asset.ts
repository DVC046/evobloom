// The silt floor (docs/game/compendium/pool.md#silt-floor): a 4 × 4 u grid that rises a little inside and
// is level at y = 0 along its edges, so any variant joins any other, turned any way. The look `d` has low humps,
// as of stones under the silt; ripples are left to the shoal, so that shallows are never mistaken.
import { defineAsset, lathe, merge, PolyMesh, type Vec3 } from '@eb/assetkit';
import type { Rng } from '@eb/shared';

const CELLS = 4;
/** The highest swell: low enough that nothing standing at y = 0 seems to sink. */
const SWELL = 0.08;

/** Three low humps on level silt. */
function humps(rng: Rng): PolyMesh {
  const half = CELLS / 2;
  const floor = new PolyMesh(
    [
      [-half, 0, -half],
      [-half, 0, half],
      [half, 0, half],
      [half, 0, -half],
    ],
    [[0, 1, 2, 3]],
  );
  // Wide and flat, no two alike: a small or steep one reads as a print stamped into the floor.
  const hump = (radius: number, height: number, x: number, z: number) => {
    const low = lathe(
      [
        [radius, 0],
        [radius * 0.5, height * 0.65],
        [0, height],
      ],
      { segments: 6 },
    );
    const [wide, deep, turn] = [rng.range(0.8, 1.25), rng.range(0.8, 1.25), rng.range(0, 3)];
    return low
      .map((p) => [p[0] * wide, p[1], p[2] * deep])
      .rotate(turn)
      .translate([x, 0, z]);
  };
  return merge(
    floor,
    hump(0.8, SWELL * 0.7, 0.3, -0.3),
    hump(0.45, SWELL * 0.4, -1.2, 1.1),
    hump(0.4, SWELL * 0.4, 1.3, 1.3),
  );
}

export const siltFloor = defineAsset({
  id: 'silt_floor',
  category: 'terrain',
  size: [CELLS, SWELL, CELLS],
  slots: ['silt'],
  variants: ['a', 'b', 'c', 'd'],
  build({ m, rng, variant }) {
    if (variant === 'd') {
      m.part(humps(rng.fork('humps')), { slot: 'silt' });
      return;
    }
    const swell = rng.fork('swell');
    const n = CELLS + 1;
    const points: Vec3[] = [];
    for (let z = 0; z < n; z++)
      for (let x = 0; x < n; x++) {
        const edge = x === 0 || z === 0 || x === CELLS || z === CELLS;
        // The middle one is always a full swell, so every variant fills its size.
        const middle = x === CELLS / 2 && z === CELLS / 2;
        const y = edge ? 0 : middle ? SWELL : swell.range(0, SWELL);
        points.push([x - CELLS / 2, y, z - CELLS / 2]);
      }
    const faces: number[][] = [];
    for (let z = 0; z < CELLS; z++)
      for (let x = 0; x < CELLS; x++) {
        const [a, b, c, d] = [z * n + x, (z + 1) * n + x, (z + 1) * n + x + 1, z * n + x + 1];
        // Triangles, not quads: a bent quad has no one plane. The diagonals alternate, so no grain shows.
        if ((x + z) % 2) faces.push([a, b, c], [a, c, d]);
        else faces.push([a, b, d], [b, c, d]);
      }
    m.part(new PolyMesh(points, faces), { slot: 'silt' });
  },
});
