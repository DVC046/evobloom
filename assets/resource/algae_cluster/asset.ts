// The algae cluster (docs/game/compendium/pool.md#algae-cluster): six cone fronds with glowing tips on a
// low mound. Each frond is its own node: the client hides one per bite, in order.
import { type ClipSpec, cone, cylinder, defineAsset, lathe, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

const COUNT = 6;
const RING = 0.27;
const BASE = 0.06;
const LEAN = 0.36;
const indices = Array.from({ length: COUNT }, (_, i) => i);
const nameOf = (i: number): string => `frond_${i + 1}`;
const angleOf = (i: number): number => (TAU * i) / COUNT;
const footOf = (i: number): Vec3 => [RING * dsin(angleOf(i)), BASE, RING * dcos(angleOf(i))];

/** Each frond leans a little after the one before it, and all end at rest. */
const sway: ClipSpec = Object.fromEntries(
  indices.map((i) => {
    const early = 0.2 + 0.02 * i;
    return [
      nameOf(i),
      [
        { t: early, rotate: [0, 0, 0.13] as Vec3 },
        { t: early + 0.45, rotate: [0, 0, -0.13] as Vec3 },
        { t: 1, rotate: [0, 0, 0] as Vec3 },
      ],
    ];
  }),
);

export const algaeCluster = defineAsset({
  id: 'algae_cluster',
  category: 'resource',
  size: [1.2, 0.75, 1.2],
  slots: ['algae', 'glow_bio'],
  nodes: Object.fromEntries(indices.map((i) => [nameOf(i), footOf(i)])),
  clips: {
    sway,
    bitten: {
      root: [
        { t: 0.15, rotate: [0, 0.1, 0.14], scale: [1.08, 0.85, 1.08] },
        { t: 0.4, rotate: [0, -0.06, -0.1], scale: [0.96, 1.06, 0.96] },
        { t: 0.7, rotate: [0, 0.03, 0.05], scale: 1 },
        { t: 1, rotate: [0, 0, 0], scale: 1 },
      ],
    },
  },
  build({ m }) {
    m.part(cylinder(0.42, 0.26, 0.12, 6), { slot: 'algae' });
    for (const i of indices) {
      const height = i % 2 === 0 ? 0.6 : 0.46;
      const lean = (mesh: ReturnType<typeof cone>) => mesh.rotate(angleOf(i), LEAN).translate(footOf(i));
      m.part(lean(cone(0.11, height, 4)), { slot: 'algae', node: nameOf(i) });
      const tip = lathe(
        [
          [0, height - 0.12],
          [0.065, height - 0.04],
          [0, height + 0.05],
        ],
        { segments: 4 },
      );
      m.part(lean(tip), { slot: 'glow_bio', node: nameOf(i) });
    }
  },
});
