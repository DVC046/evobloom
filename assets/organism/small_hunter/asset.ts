// The Small Hunter (docs/game/compendium/organisms.md#small-hunter): a long body, a hinged jaw, two knife
// fins folded back and a tail. `warn` throws the fins wide: the outline alone tells it. `warn` ends in the
// pose `lunge` starts from.
import { cone, defineAsset, icosphere, lathe, merge, type Point2, prism, type Vec3 } from '@eb/assetkit';
import { TAU } from '@eb/shared';

const MID = 0.27;
const JAW: Vec3 = [0, 0.1, 0.12];
const FIN: Vec3 = [0.17, 0.27, 0.06];
const TAIL: Vec3 = [0, MID, -0.36];

/** Folded back, seen from above, from the left fin's joint. */
const BLADE: Point2[] = [
  [-0.04, 0.1],
  [0.35, -0.34],
  [0.12, -0.24],
  [-0.04, -0.14],
];
/** The leading edge that lights. */
const EDGE: Point2[] = [
  [-0.02, 0.13],
  [0.03, 0.12],
  [0.38, -0.37],
  [0.29, -0.3],
];

export const smallHunter = defineAsset({
  id: 'small_hunter',
  category: 'organism',
  size: [1.12, 0.56, 1.2],
  slots: ['flesh', 'eye', 'glow_danger'],
  nodes: {
    body: [0, MID, 0],
    jaw: JAW,
    fin_l: FIN,
    fin_r: [-FIN[0], FIN[1], FIN[2]],
    tail: TAIL,
  },
  clips: {
    swim: {
      body: [
        { t: 0.25, rotate: [0.07, 0, 0] },
        { t: 0.75, rotate: [-0.07, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      tail: [
        { t: 0.25, rotate: [-0.5, 0, 0] },
        { t: 0.75, rotate: [0.5, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      fin_l: [
        { t: 0.5, rotate: [-0.15, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      fin_r: [
        { t: 0.5, rotate: [0.15, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
    },
    warn: {
      root: [{ t: 1, translate: [0, 0, -0.18], scale: [1.08, 1.05, 0.86] }],
      jaw: [{ t: 1, translate: [0, -0.02, 0.08] }],
      fin_l: [
        { t: 0.45, rotate: [-1.05, 0, 0.2], scale: 1.45, ease: 'out-back' },
        { t: 1, rotate: [-1.2, 0, 0.25], scale: 1.6 },
      ],
      fin_r: [
        { t: 0.45, rotate: [1.05, 0, -0.2], scale: 1.45, ease: 'out-back' },
        { t: 1, rotate: [1.2, 0, -0.25], scale: 1.6 },
      ],
    },
    lunge: {
      root: [
        { t: 0, translate: [0, 0, -0.18], scale: [1.08, 1.05, 0.86] },
        { t: 0.3, translate: [0, 0, 0], scale: [0.85, 0.92, 1.3], ease: 'out-back' },
        { t: 1, translate: [0, 0, 0], scale: [0.9, 0.95, 1.2] },
      ],
      jaw: [
        { t: 0, translate: [0, -0.02, 0.08] },
        { t: 1, translate: [0, -0.02, 0.12] },
      ],
      fin_l: [
        { t: 0, rotate: [-1.2, 0, 0.25], scale: 1.6 },
        { t: 0.3, rotate: [0.15, 0, 0], scale: 1.1 },
        { t: 1, rotate: [0.1, 0, 0], scale: 1 },
      ],
      fin_r: [
        { t: 0, rotate: [1.2, 0, -0.25], scale: 1.6 },
        { t: 0.3, rotate: [-0.15, 0, 0], scale: 1.1 },
        { t: 1, rotate: [-0.1, 0, 0], scale: 1 },
      ],
    },
    // Open wide, snap shut, settle.
    bite: {
      root: [
        { t: 0.3, scale: [1.05, 1, 1.05] },
        { t: 0.45, scale: [1.12, 0.95, 0.9] },
        { t: 1, scale: 1, ease: 'out-back' },
      ],
      jaw: [
        { t: 0.3, translate: [0, -0.02, 0.18], scale: [1.25, 1, 1.15] },
        { t: 0.45, translate: [0, 0.03, -0.04], scale: 1 },
        { t: 1, translate: [0, 0, 0], scale: 1 },
      ],
    },
    // One slow turn on the spot, the fins hanging: it loops.
    stunned: {
      root: [{ t: 1, rotate: [TAU, 0, 0] }],
      fin_l: [
        { t: 0, rotate: [0.35, 0, -0.5] },
        { t: 1, rotate: [0.35, 0, -0.5] },
      ],
      fin_r: [
        { t: 0, rotate: [-0.35, 0, 0.5] },
        { t: 1, rotate: [-0.35, 0, 0.5] },
      ],
      tail: [
        { t: 0, rotate: [0.4, 0, 0] },
        { t: 1, rotate: [0.4, 0, 0] },
      ],
    },
    dissolve: {
      root: [
        { t: 0.2, scale: [1.1, 1.05, 1.1] },
        { t: 1, scale: [0.35, 0.05, 0.35] },
      ],
    },
  },
  build({ m }) {
    // The profile runs from the tail to the snout, turned to lie along +Z.
    const body = lathe(
      [
        [0.05, -0.42],
        [0.13, -0.26],
        [0.21, -0.02],
        [0.24, 0.2],
        [0.17, 0.4],
        [0.06, 0.48],
      ],
      { segments: 8 },
    )
      .rotate(0, TAU / 4)
      .scale([1, 0.85, 1])
      .translate([0, MID, 0]);
    m.part(body, { slot: 'flesh', node: 'body' });

    const jaw = prism(
      [
        [-0.2, 0],
        [0.2, 0],
        [0.23, 0.26],
        [0.13, 0.46],
        [-0.13, 0.46],
        [-0.23, 0.26],
      ],
      JAW[1],
    ).translate([0, 0, JAW[2]]);
    m.part(jaw, { slot: 'flesh', node: 'jaw' });
    const tooth = (x: number, z: number) => cone(0.035, 0.1, 4).translate([x, JAW[1] - 0.01, z]);
    m.part(merge(tooth(0.09, 0.53), tooth(0.17, 0.42)).symmetric(), { slot: 'eye', node: 'jaw' });

    const eye = icosphere(0.08).translate([0.14, 0.43, 0.24]);
    m.part(eye.symmetric(), { slot: 'eye', node: 'body' });
    // Dark at rest, lit with the fins' edges.
    const pupil = icosphere(0.045, 0).translate([0.145, 0.475, 0.285]);
    m.part(pupil.symmetric(), { slot: 'glow_danger', node: 'body' });

    for (const [node, side] of [
      ['fin_l', 1],
      ['fin_r', -1],
    ] as const) {
      const blade = prism(BLADE, 0.04).translate([FIN[0], FIN[1] - 0.02, FIN[2]]);
      const edge = prism(EDGE, 0.06).translate([FIN[0], FIN[1] - 0.03, FIN[2]]);
      m.part(side === 1 ? blade : blade.mirror(), { slot: 'flesh', node });
      m.part(side === 1 ? edge : edge.mirror(), { slot: 'glow_danger', node });
    }

    const tail = prism(
      [
        [0.04, 0.04],
        [0.05, -0.08],
        [0.2, -0.24],
        [0, -0.15],
        [-0.2, -0.24],
        [-0.05, -0.08],
        [-0.04, 0.04],
      ],
      0.05,
    ).translate([0, TAIL[1] - 0.025, TAIL[2]]);
    m.part(tail, { slot: 'flesh', node: 'tail' });
  },
});
