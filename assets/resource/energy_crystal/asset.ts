// The energy crystal (docs/game/compendium/pool.md#energy-crystal): three long octahedra leaning apart
// round a glowing core, pulsing.
import { defineAsset, lathe, type PolyMesh } from '@eb/assetkit';

/** [height, radius, yaw, lean]: one tall point and two shorter ones leaning away from it, uneven. */
const POINTS = [
  [0.6, 0.13, 0.4, -0.12],
  [0.44, 0.11, 1.1, 0.75],
  [0.36, 0.1, 4.0, 0.8],
] as const;

/** An octahedron on its lower point, widest under its middle. */
const point = (radius: number, height: number, segments = 4): PolyMesh =>
  lathe(
    [
      [0, 0],
      [radius, height * 0.4],
      [0, height],
    ],
    { segments },
  );

export const energyCrystal = defineAsset({
  id: 'energy_crystal',
  category: 'resource',
  size: [0.6, 0.6, 0.6],
  slots: ['crystal', 'glow_energy'],
  motion: { root: { kind: 'pulse', period: 1.8, amount: 0.08 } },
  build({ m }) {
    for (const [height, radius, yaw, lean] of POINTS)
      m.part(point(radius, height, 5).rotate(yaw, lean), { slot: 'crystal' });
    // Wider than the points' feet: its light shows between them.
    m.part(point(0.17, 0.3, 6), { slot: 'glow_energy' });
  },
});
