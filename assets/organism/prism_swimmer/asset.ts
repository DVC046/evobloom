// The Prism Swimmer (docs/game/compendium/organisms.md#prism-swimmer): the tiny swimmer cut from crystal.
// The prisms lie across its slim back and stand out at both sides, and the tail is forked: a toothed outline
// that no other swimmer has.
import { defineAsset, lathe, merge, prism, type Vec3 } from '@eb/assetkit';
import { TAU } from '@eb/shared';

const MID = 0.12;
const TAIL: Vec3 = [0, MID, -0.14];
const PRISMS: Vec3 = [0, MID + 0.07, 0.04];

export const prismSwimmer = defineAsset({
  id: 'prism_swimmer',
  category: 'organism',
  size: [0.42, 0.3, 0.7],
  slots: ['crystal', 'glow_rare'],
  nodes: { body: [0, MID, 0], tail: TAIL, prisms: PRISMS },
  clips: {
    swim: {
      root: [
        { t: 0.25, rotate: [0.07, 0, 0.12] },
        { t: 0.75, rotate: [-0.07, 0, -0.12] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      tail: [
        { t: 0.25, rotate: [-0.45, 0, 0] },
        { t: 0.75, rotate: [0.45, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
    },
    // Long and thin, the prisms folded in, the tail at three times the pace: it loops.
    flee: {
      root: [
        { t: 0, scale: [0.85, 0.9, 1.3] },
        { t: 1, scale: [0.85, 0.9, 1.3] },
      ],
      tail: [
        { t: 0, rotate: [0, 0, 0] },
        { t: 0.08, rotate: [-0.7, 0, 0] },
        { t: 0.25, rotate: [0.7, 0, 0] },
        { t: 0.42, rotate: [-0.7, 0, 0] },
        { t: 0.58, rotate: [0.7, 0, 0] },
        { t: 0.75, rotate: [-0.7, 0, 0] },
        { t: 0.92, rotate: [0.7, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      prisms: [
        { t: 0, scale: [0.8, 1, 1] },
        { t: 1, scale: [0.8, 1, 1] },
      ],
    },
    // Two beats, the second the greater; the colours are the client's.
    shimmer: {
      prisms: [
        { t: 0.2, scale: [1.2, 1.2, 1.05] },
        { t: 0.4, scale: 1 },
        { t: 0.65, scale: [1.4, 1.4, 1.1], ease: 'out-back' },
        { t: 1, scale: 1 },
      ],
    },
  },
  build({ m }) {
    // Five long facets from the tail to a pointed snout.
    const body = lathe(
      [
        [0.03, -0.18],
        [0.12, 0.08],
        [0.1, 0.2],
        [0.015, 0.35],
      ],
      { segments: 5 },
    )
      .rotate(0, TAU / 4)
      .translate([0, MID, 0]);
    m.part(body, { slot: 'crystal', node: 'body' });

    // Eight faces each: the smallest solid that glints.
    const gem = (z: number, wide: number) =>
      lathe(
        [
          [0, -1],
          [1, 0],
          [0, 1],
        ],
        { segments: 4 },
      )
        .scale([wide, wide / 2, 0.08])
        .translate([0, PRISMS[1], z]);
    m.part(merge(gem(0.18, 0.15), gem(0.04, 0.2), gem(-0.09, 0.13)), { slot: 'glow_rare', node: 'prisms' });

    const tail = prism(
      [
        [0.02, 0.02],
        [0.17, -0.21],
        [0, -0.09],
        [-0.17, -0.21],
        [-0.02, 0.02],
      ],
      0.03,
    ).translate([0, MID - 0.015, TAIL[2]]);
    m.part(tail, { slot: 'crystal', node: 'tail' });
  },
});
