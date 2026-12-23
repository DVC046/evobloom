// The silt floor (docs/game/compendium/pool.md#silt-floor): a 4 × 4 u grid that rises a little inside and
// is level at y = 0 along its edges, so any variant joins any other, turned any way.
import { defineAsset, PolyMesh, type Vec3 } from '@eb/assetkit';

const CELLS = 4;
/** The highest swell: low enough that nothing standing at y = 0 seems to sink. */
const SWELL = 0.08;

export const siltFloor = defineAsset({
  id: 'silt_floor',
  category: 'terrain',
  size: [CELLS, SWELL, CELLS],
  slots: ['silt'],
  variants: ['a', 'b', 'c'],
  build({ m, rng }) {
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
