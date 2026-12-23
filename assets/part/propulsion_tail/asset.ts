// The Propulsion Tail (docs/game/compendium/creature.md#propulsion-tail): a stub on the socket, two tapering
// segments and a flat fin, wide seen from above. The nodes are not nested, so `chain` moves each joint
// with the piece before it. Rank II adds a smaller fan across the second segment, rank III a ridge of glowing
// dots along the first; each rank node moves with its segment.
import {
  add,
  type ClipSpec,
  defineAsset,
  icosphere,
  type Key,
  lathe,
  prism,
  rotate,
  type Vec3,
} from '@eb/assetkit';
import { dsin, TAU } from '@eb/shared';

const NAMES = ['segment_1', 'segment_2', 'fin'] as const;
const JOINTS: Record<(typeof NAMES)[number], Vec3> = {
  segment_1: [0, 0, -0.13],
  segment_2: [0, 0, -0.29],
  fin: [0, 0, -0.42],
};

/** A tapered piece along -Z from `from` to `to`, a little flattened. */
const taper = (from: number, to: number, rFrom: number, rTo: number) =>
  lathe(
    [
      [rFrom, 0],
      [rTo, from - to],
    ],
    { segments: 7 },
  )
    .rotate(0, -TAU / 4)
    .scale([1, 0.85, 1])
    .translate([0, 0, from]);

interface Moment {
  t: number;
  /** Each piece's yaw, against the body. */
  yaw?: Vec3;
  /** How much longer the two segments are. */
  stretch?: number;
  /** The fin's own scale. */
  fin?: Vec3;
  ease?: Key['ease'];
}

/** Rank nodes ride on a segment: the same pivot, the same keys. */
const RIDES = { rank_2: 'segment_2', rank_3: 'segment_1' } as const;

/** The keys that keep the pieces joined end to end. */
function chain(moments: Moment[]): ClipSpec {
  const clip: Record<(typeof NAMES)[number], Key[]> = { segment_1: [], segment_2: [], fin: [] };
  for (const { t, yaw = [0, 0, 0], stretch = 1, fin, ease = 'linear' } of moments) {
    let at: Vec3 = JOINTS.segment_1;
    NAMES.forEach((name, i) => {
      const rest = JOINTS[name];
      const angle = yaw[i] as number;
      const scale: Vec3 = name === 'fin' ? (fin ?? [1, 1, 1]) : [1, 1, stretch];
      clip[name].push({ t, rotate: [angle, 0, 0], translate: [at[0], 0, at[2] - rest[2]], scale, ease });
      const next = NAMES[i + 1];
      if (next) at = add(at, rotate([0, 0, (JOINTS[next][2] - rest[2]) * stretch], angle));
    });
  }
  return { ...clip, rank_2: clip[RIDES.rank_2], rank_3: clip[RIDES.rank_3] };
}

const BEATS = 12;

export const propulsionTail = defineAsset({
  id: 'propulsion_tail',
  category: 'part',
  socket: 'rear',
  size: [0.42, 0.26, 0.7],
  slots: ['flesh', 'membrane', 'glow_bio'],
  nodes: { ...JOINTS, rank_2: JOINTS[RIDES.rank_2], rank_3: JOINTS[RIDES.rank_3] },
  clips: {
    // A wave that runs down the tail and grows; it loops.
    beat: chain(
      Array.from({ length: BEATS + 1 }, (_, i) => {
        const phase = (TAU * (i % BEATS)) / BEATS;
        return {
          t: i / BEATS,
          yaw: [0.28 * dsin(phase), 0.5 * dsin(phase - 0.8), 0.75 * dsin(phase - 1.6)] as Vec3,
        };
      }),
    ),
    // Straight and long, the fin flared for as long as the burst lasts.
    burst: chain([
      { t: 0 },
      { t: 0.25, stretch: 1.2, fin: [1.8, 1, 1.15], ease: 'out-back' },
      { t: 0.75, stretch: 1.15, fin: [1.7, 1, 1.1] },
      { t: 1 },
    ]),
  },
  build({ m }) {
    m.part(taper(0.06, -0.15, 0.15, 0.1), { slot: 'flesh' });
    m.part(taper(-0.11, -0.31, 0.125, 0.07), { slot: 'flesh', node: 'segment_1' });
    m.part(taper(-0.27, -0.45, 0.095, 0.04), { slot: 'flesh', node: 'segment_2' });
    const fin = prism(
      [
        [0, -0.38],
        [0.21, -0.55],
        [0, -0.64],
        [-0.21, -0.55],
      ],
      0.04,
    ).translate([0, -0.02, 0]);
    m.part(fin, { slot: 'membrane', node: 'fin' });
    const fan = prism(
      [
        [0, -0.25],
        [0.17, -0.33],
        [0, -0.37],
        [-0.17, -0.33],
      ],
      0.03,
    ).translate([0, -0.015, 0]);
    m.part(fan, { slot: 'membrane', node: 'rank_2' });
    for (const z of [-0.15, -0.2, -0.25])
      m.part(icosphere(0.024, 0).translate([0, 0.095 + (z + 0.15) * 0.24, z]), {
        slot: 'glow_bio',
        node: 'rank_3',
      });
  },
});
