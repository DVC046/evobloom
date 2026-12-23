// The Basic Predator (docs/game/compendium/organisms.md#basic-predator): a broad armoured lump with a mouth
// for a face. `warn` heaves the head up and back while the jaw slides out below it: seen from above the
// mouth doubles the front of the outline, its inside lit. `warn` ends in the pose `lunge` starts from.
import {
  cone,
  defineAsset,
  dome,
  icosphere,
  lathe,
  merge,
  type Point2,
  prism,
  type Vec3,
} from '@eb/assetkit';
import { TAU } from '@eb/shared';

const MID = 0.64;
const JAW: Vec3 = [0, 0.3, 0.15];
const FIN: Vec3 = [0.8, 0.45, -0.1];
const TAIL: Vec3 = [0, 0.55, -0.98];

/** The jaw from above; it runs on under the body, so that no gap opens as it slides out; `inset` draws the mouth's inside within it. */
const jawOutline = (inset: number): Point2[] => [
  [-0.7 + inset, -0.5],
  [0.7 - inset, -0.5],
  [0.92 - inset, 0.55],
  [0.6 - inset, 1.05 - inset],
  [0.25 - inset / 2, 1.23 - inset],
  [-0.25 + inset / 2, 1.23 - inset],
  [-0.6 + inset, 1.05 - inset],
  [-0.92 + inset, 0.55],
];

export const basicPredator = defineAsset({
  id: 'basic_predator',
  category: 'organism',
  size: [2.6, 1.4, 2.8],
  slots: ['flesh', 'shell', 'eye', 'glow_danger'],
  nodes: {
    body: [0, MID, -0.4],
    jaw: JAW,
    fin_l: FIN,
    fin_r: [-FIN[0], FIN[1], FIN[2]],
    tail: TAIL,
  },
  clips: {
    swim: {
      body: [
        { t: 0.25, rotate: [0.04, 0, 0.03] },
        { t: 0.75, rotate: [-0.04, 0, -0.03] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      tail: [
        { t: 0.25, rotate: [-0.35, 0, 0] },
        { t: 0.75, rotate: [0.35, 0, 0] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      fin_l: [
        { t: 0.4, rotate: [-0.35, 0, 0.1] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      fin_r: [
        { t: 0.4, rotate: [0.35, 0, -0.1] },
        { t: 1, rotate: [0, 0, 0] },
      ],
    },
    warn: {
      body: [{ t: 1, rotate: [0, -0.42, 0], translate: [0, 0.08, -0.3] }],
      jaw: [{ t: 1, translate: [0, -0.02, 0.3], scale: [1.12, 1, 1.15] }],
      tail: [{ t: 1, translate: [0, -0.1, -0.2] }],
      fin_l: [{ t: 1, rotate: [-0.5, 0, 0.2], translate: [0, 0, -0.2] }],
      fin_r: [{ t: 1, rotate: [0.5, 0, -0.2], translate: [0, 0, -0.2] }],
    },
    lunge: {
      root: [
        { t: 0.4, scale: [0.92, 0.96, 1.16], ease: 'out-back' },
        { t: 1, scale: [0.95, 0.97, 1.1] },
      ],
      body: [
        { t: 0, rotate: [0, -0.42, 0], translate: [0, 0.08, -0.3] },
        { t: 0.4, rotate: [0, -0.3, 0], translate: [0, 0.05, 0] },
        { t: 1, rotate: [0, -0.3, 0], translate: [0, 0.05, 0] },
      ],
      jaw: [
        { t: 0, translate: [0, -0.02, 0.3], scale: [1.12, 1, 1.15] },
        { t: 1, translate: [0, -0.02, 0.3], scale: [1.1, 1, 1.1] },
      ],
      tail: [
        { t: 0, translate: [0, -0.1, -0.2] },
        { t: 0.4, translate: [0, 0, 0] },
      ],
      fin_l: [
        { t: 0, rotate: [-0.5, 0, 0.2], translate: [0, 0, -0.2] },
        { t: 0.4, rotate: [0.4, 0, 0], translate: [0, 0, 0] },
      ],
      fin_r: [
        { t: 0, rotate: [0.5, 0, -0.2], translate: [0, 0, -0.2] },
        { t: 0.4, rotate: [-0.4, 0, 0], translate: [0, 0, 0] },
      ],
    },
    // Slower than the hunter's: gape, clap shut, settle.
    bite: {
      root: [
        { t: 0.5, scale: 1 },
        { t: 0.65, scale: [1.08, 0.92, 0.95] },
        { t: 1, scale: 1, ease: 'out-back' },
      ],
      body: [
        { t: 0.4, rotate: [0, -0.35, 0], translate: [0, 0.05, 0] },
        { t: 0.6, rotate: [0, 0.08, 0], translate: [0, 0, 0.05] },
        { t: 1, rotate: [0, 0, 0], translate: [0, 0, 0] },
      ],
      jaw: [
        { t: 0.4, translate: [0, -0.02, 0.3], scale: [1.1, 1, 1.1] },
        { t: 0.6, translate: [0, 0, -0.05], scale: 1 },
        { t: 1, translate: [0, 0, 0], scale: 1 },
      ],
    },
    stunned: {
      root: [{ t: 1, rotate: [TAU, 0, 0] }],
      jaw: [
        { t: 0, translate: [0, -0.02, 0.14] },
        { t: 1, translate: [0, -0.02, 0.14] },
      ],
      fin_l: [
        { t: 0, rotate: [0.4, 0, -0.45] },
        { t: 1, rotate: [0.4, 0, -0.45] },
      ],
      fin_r: [
        { t: 0, rotate: [-0.4, 0, 0.45] },
        { t: 1, rotate: [-0.4, 0, 0.45] },
      ],
    },
    dissolve: {
      root: [
        { t: 0.25, scale: [1.06, 1.04, 1.06] },
        { t: 1, scale: [0.4, 0.05, 0.4] },
      ],
    },
  },
  build({ m }) {
    const body = lathe(
      [
        [0.2, -1.1],
        [0.62, -0.82],
        [0.92, -0.25],
        [0.95, 0.3],
        [0.78, 0.8],
        [0.4, 1.06],
      ],
      { segments: 10 },
    )
      .rotate(0, TAU / 4)
      .scale([1, 0.62, 1])
      .translate([0, MID, 0]);
    m.part(body, { slot: 'flesh', node: 'body' });

    // Three bony plates down the back, the middle one the largest.
    for (const [width, y, z] of [
      [0.42, 0.95, -0.72],
      [0.62, 1.07, -0.2],
      [0.5, 1.12, 0.34],
    ] as const)
      m.part(dome(width, { height: 0.24, segments: 6, rings: 2 }).scale([1, 1, 0.6]).translate([0, y, z]), {
        slot: 'shell',
        node: 'body',
      });

    const eye = icosphere(0.13).translate([0.42, 1.06, 0.68]);
    m.part(eye.symmetric(), { slot: 'eye', node: 'body' });

    m.part(prism(jawOutline(0), 0.28).translate([0, 0, JAW[2]]), { slot: 'flesh', node: 'jaw' });
    m.part(prism(jawOutline(0.12), 0.05).translate([0, 0.26, JAW[2]]), { slot: 'glow_danger', node: 'jaw' });
    const tooth = (x: number, z: number) => cone(0.08, 0.2, 5).translate([x, 0.27, JAW[2] + z]);
    m.part(merge(tooth(0.2, 1.13), tooth(0.54, 0.98), tooth(0.78, 0.68)).symmetric(), {
      slot: 'eye',
      node: 'jaw',
    });

    const fin = prism(
      [
        [-0.05, 0.25],
        [0.38, 0],
        [0.46, -0.32],
        [0.2, -0.38],
        [-0.05, -0.25],
      ],
      0.12,
    ).translate([FIN[0], FIN[1] - 0.06, FIN[2]]);
    m.part(fin.clone(), { slot: 'flesh', node: 'fin_l' });
    m.part(fin.mirror(), { slot: 'flesh', node: 'fin_r' });

    const tail = prism(
      [
        [0.18, 0.1],
        [0.32, -0.36],
        [0, -0.26],
        [-0.32, -0.36],
        [-0.18, 0.1],
      ],
      0.14,
    ).translate([0, TAIL[1] - 0.07, TAIL[2]]);
    m.part(tail, { slot: 'flesh', node: 'tail' });
  },
});
