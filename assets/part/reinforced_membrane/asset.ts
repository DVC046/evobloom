// The Reinforced Membrane (docs/game/compendium/creature.md#reinforced-membrane): six flat hexagonal plates on
// the upper body, clear of the eyes, each with a translucent bevelled edge sunk into the skin. They have no
// underside: it would lie inside the body.
import { defineAsset, lathe, merge, type PolyMesh, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

/** The Blob's half axes: the plates lie on its skin. */
const SKIN: Vec3 = [0.5, 0.42, 0.5];
const DEGREE = TAU / 360;

/** Lays a plate made around +Y on the skin, facing `yaw` from the front and `up` degrees above level. */
function onSkin(plate: PolyMesh, yaw: number, up: number): PolyMesh {
  const [a, e] = [yaw * DEGREE, up * DEGREE];
  const normal: Vec3 = [dsin(a) * dcos(e), dsin(e), dcos(a) * dcos(e)];
  const k = normal.map((n, i) => n * (SKIN[i] as number)) as Vec3;
  const l = Math.sqrt(k[0] * k[0] + k[1] * k[1] + k[2] * k[2]);
  const at = k.map((n, i) => (n * (SKIN[i] as number)) / l) as Vec3;
  return plate.rotate(a, TAU / 4 - e).translate(at);
}

/** Yaw and height in degrees: two at the sides, three behind, one on top. */
const PLATES: [number, number][] = [
  [80, 30],
  [-80, 30],
  [131, 30],
  [-131, 30],
  [180, 30],
  [180, 88],
];

export const reinforcedMembrane = defineAsset({
  id: 'reinforced_membrane',
  category: 'part',
  socket: 'skin',
  size: [1.04, 0.52, 1.04],
  slots: ['shell', 'membrane'],
  nodes: { plates: [0, 0, 0] },
  clips: {
    // The plates press in and bounce out.
    brace: {
      plates: [
        { t: 0.2, scale: 0.93 },
        { t: 0.6, scale: 1.07, ease: 'out-back' },
        { t: 1, scale: 1 },
      ],
    },
  },
  build({ m }) {
    const hexagon = (profile: [number, number][]) =>
      merge(...PLATES.map(([yaw, up]) => onSkin(lathe(profile, { segments: 6, caps: false }), yaw, up)));
    const shell = hexagon([
      [0.15, -0.02],
      [0.133, 0.013],
      [0, 0.013],
    ]);
    const edge = hexagon([
      [0.185, -0.05],
      [0.15, -0.01],
    ]);
    m.part(shell, { slot: 'shell', node: 'plates' });
    m.part(edge, { slot: 'membrane', node: 'plates' });
  },
});
