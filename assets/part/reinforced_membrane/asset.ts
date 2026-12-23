// The Reinforced Membrane (docs/game/compendium/creature.md#reinforced-membrane): flat hexagonal plates in a
// ring low round the body, clear of the eyes, the top and the tail, each a `shell` face on a translucent bevelled skirt sunk
// into the skin. Rank II adds a plate on the upper back, rank III a stud on every plate. They have no
// underside: it would lie inside the body.
import { cone, defineAsset, type Key, lathe, type PolyMesh } from '@eb/assetkit';
import { TAU } from '@eb/shared';
import { flat, onSkin, ring } from '../../lib/skin';

type At = [yaw: number, up: number];
/** Where each rank's plates face, in degrees: three a side, from behind the eyes to beside the tail. */
const RANK_1: At[] = [
  [62, 10],
  [-62, 10],
  [100, 22],
  [-100, 22],
  [140, 22],
  [-140, 22],
];
const RANK_2: At[] = [[180, 50]];

const TOP = 0.013;
const SHELL = 0.13;

/** The plates press in and bounce out: the same keys for every node, which all turn about the centre. */
const brace: Key[] = [
  { t: 0.2, scale: 0.93 },
  { t: 0.6, scale: 1.07, ease: 'out-back' },
  { t: 1, scale: 1 },
];

export const reinforcedMembrane = defineAsset({
  id: 'reinforced_membrane',
  category: 'part',
  socket: 'skin',
  size: [1.07, 0.52, 1.07],
  slots: ['shell', 'membrane'],
  nodes: { plates: [0, 0, 0], rank_2: [0, 0, 0], rank_3: [0, 0, 0] },
  clips: { brace: { plates: brace, rank_2: brace, rank_3: brace } },
  build({ m }) {
    const plate = (at: At[], node: string) => {
      for (const [yaw, up] of at) {
        const top = flat(ring(6, SHELL, TAU / 12), TOP);
        const skirt = lathe(
          [
            [0.17, -0.05],
            [SHELL, TOP],
          ],
          { segments: 6, caps: false },
        ).rotate(TAU / 12);
        m.part(onSkin(top, yaw, up), { slot: 'shell', node });
        m.part(onSkin(skirt, yaw, up), { slot: 'membrane', node });
      }
    };
    plate(RANK_1, 'plates');
    plate(RANK_2, 'rank_2');
    for (const [yaw, up] of [...RANK_1, ...RANK_2]) {
      const stud: PolyMesh = cone(0.035, 0.045, 4).translate([0, TOP, 0]);
      m.part(onSkin(stud, yaw, up), { slot: 'shell', node: 'rank_3' });
    }
  },
});
