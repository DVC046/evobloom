// The Tiny Swimmer (docs/game/compendium/organisms.md#tiny-swimmer): a teardrop, a flat triangle of a tail
// and an eye each side that bulges out of the outline. Pale sky blue, as harmless as its redesign: the pink of flesh is the
// hunters' (M5.B2).
import { defineAsset, icosphere, lathe, prism, type Vec3 } from '@eb/assetkit';
import { TAU } from '@eb/shared';

const MID = 0.14;
const TAIL: Vec3 = [0, MID, -0.12];

export const tinySwimmer = defineAsset({
  id: 'tiny_swimmer',
  category: 'organism',
  size: [0.4, 0.28, 0.6],
  slots: ['shell', 'eye'],
  nodes: { body: [0, MID, 0], tail: TAIL },
  clips: {
    swim: {
      body: [
        { t: 0.25, rotate: [0.08, 0, 0] },
        { t: 0.75, rotate: [-0.08, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      tail: [
        { t: 0.25, rotate: [-0.5, 0, 0] },
        { t: 0.75, rotate: [0.5, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
    },
    // Long and thin for as long as it lasts, the tail at three times the pace: it loops.
    flee: {
      root: [
        { t: 0, scale: [0.8, 0.9, 1.3] },
        { t: 1, scale: [0.8, 0.9, 1.3] },
      ],
      tail: [
        { t: 0, rotate: [0, 0, 0] },
        { t: 0.08, rotate: [-0.75, 0, 0] },
        { t: 0.25, rotate: [0.75, 0, 0] },
        { t: 0.42, rotate: [-0.75, 0, 0] },
        { t: 0.58, rotate: [0.75, 0, 0] },
        { t: 0.75, rotate: [-0.75, 0, 0] },
        { t: 0.92, rotate: [0.75, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
    },
  },
  build({ m }) {
    // From the tail to the round head, turned to lie along +Z.
    const body = lathe(
      [
        [0.03, -0.17],
        [0.09, -0.04],
        [0.14, 0.1],
        [0.13, 0.2],
        [0.06, 0.29],
      ],
      { segments: 8 },
    )
      .rotate(0, TAU / 4)
      .translate([0, MID, 0]);
    m.part(body, { slot: 'shell', node: 'body' });
    const eye = icosphere(0.07).translate([0.125, MID + 0.05, 0.15]);
    m.part(eye.symmetric(), { slot: 'eye', node: 'body' });

    const tail = prism(
      [
        [0.02, 0.02],
        [0.13, -0.18],
        [-0.13, -0.18],
        [-0.02, 0.02],
      ],
      0.03,
    ).translate([0, MID - 0.015, TAIL[2]]);
    m.part(tail, { slot: 'shell', node: 'tail' });
  },
});
