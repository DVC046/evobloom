// The Genesis Node (docs/game/compendium/pool.md#genesis-node): four shell petals closed over a glowing core
// on a rock ring. North is -Z, as on the map. The core rides up a fixed stalk as the petals open; `waking`
// ends in the pose `awake` holds.
import {
  type ClipSpec,
  cylinder,
  defineAsset,
  icosphere,
  type Key,
  lathe,
  type Point2,
  PolyMesh,
  type Vec3,
} from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

/** Each petal: its direction (yaw from +Z) and the turn that opens it. */
const OPEN = 0.95;
const HINGE = 0.86;
const FOOT = 0.26;
const PETALS: Record<string, { yaw: number; at: Vec3; open: Vec3 }> = {
  petal_n: { yaw: TAU / 2, at: [0, FOOT, -HINGE], open: [0, -OPEN, 0] },
  petal_e: { yaw: TAU / 4, at: [HINGE, FOOT, 0], open: [0, 0, -OPEN] },
  petal_s: { yaw: 0, at: [0, FOOT, HINGE], open: [0, OPEN, 0] },
  petal_w: { yaw: -TAU / 4, at: [-HINGE, FOOT, 0], open: [0, 0, OPEN] },
};
const CORE: Vec3 = [0, 0.72, 0];
const RISE: Vec3 = [0, 0.55, 0];
/** The core awake: risen, a little higher at the top of its bob, and swollen. */
const BOB: Vec3 = [0, 0.63, 0];
const AWAKE_SCALE = 1.25;

/** The closed bud's outline as [radius, height], foot to tip. */
const BUD: Point2[] = [
  [0.86, 0.22],
  [1.02, 0.6],
  [0.94, 1.05],
  [0.62, 1.48],
  [0.14, 1.8],
];

/** A curved slab: the profile turned through `half` radians to either side of +Z, `thick` deep. */
function shellPatch(profile: readonly Point2[], half: number, columns: number, thick: number): PolyMesh {
  const mesh = new PolyMesh();
  const width = columns + 1;
  const layer = profile.length * width;
  for (const depth of [0, thick])
    for (const [r, y] of profile)
      for (let i = 0; i <= columns; i++) {
        const a = half * ((2 * i) / columns - 1);
        const radius = Math.max(0.02, r - depth);
        mesh.positions.push([radius * dsin(a), y, radius * dcos(a)]);
      }
  for (let j = 0; j + 1 < profile.length; j++)
    for (let i = 0; i < columns; i++) {
      const a = j * width + i;
      mesh.faces.push([a, a + 1, a + 1 + width, a + width]);
      mesh.faces.push([layer + a + width, layer + a + 1 + width, layer + a + 1, layer + a]);
    }
  // The rim, walked counter-clockwise seen from outside.
  const top = (profile.length - 1) * width;
  const rim: number[] = [];
  for (let i = 0; i < columns; i++) rim.push(i);
  for (let j = 0; j + 1 < profile.length; j++) rim.push(j * width + columns);
  for (let i = columns; i > 0; i--) rim.push(top + i);
  for (let j = profile.length - 1; j > 0; j--) rim.push(j * width);
  rim.forEach((a, k) => {
    const b = rim[(k + 1) % rim.length] as number;
    mesh.faces.push([b, a, layer + a, layer + b]);
  });
  return mesh;
}

/** Each petal's keys about its own hinge, `share` 1 open; `i` is its place in `PETALS`, so they can go one by one. */
const petals = (keys: (i: number) => { t: number; share: number; ease?: Key['ease'] }[]): ClipSpec =>
  Object.fromEntries(
    Object.entries(PETALS).map(([node, { open }], i) => [
      node,
      keys(i).map(({ t, share, ease = 'linear' }): Key => {
        const rotate: Vec3 = [open[0] * share, open[1] * share, open[2] * share];
        return { t, rotate, ease };
      }),
    ]),
  );

export const genesisNode = defineAsset({
  id: 'genesis_node',
  category: 'structure',
  size: [3, 1.8, 3],
  slots: ['shell', 'biomech', 'glow_energy', 'rock_dark'],
  nodes: {
    base: [0, 0, 0],
    ...Object.fromEntries(Object.entries(PETALS).map(([node, { at }]) => [node, at])),
    core: CORE,
  },
  clips: {
    dormant: {
      core: [
        { t: 0.5, scale: 1.14 },
        { t: 1, scale: 1 },
      ],
    },
    // A crack of light at every seam, then the bud opens petal by petal, north first round to the west, each
    // swinging a little past open; last the core rises on its stalk. It ends in the pose `awake` starts from.
    waking: {
      ...petals((i) => [
        { t: 0.12, share: 0.1 },
        { t: 0.2 + 0.12 * i, share: 0.14 },
        { t: 0.5 + 0.12 * i, share: 1, ease: 'out-back' },
      ]),
      core: [
        { t: 0.12, scale: 1.18, translate: [0, 0, 0] },
        { t: 0.3, scale: 1.05 },
        { t: 0.45, translate: [0, 0, 0] },
        { t: 0.92, scale: AWAKE_SCALE, translate: RISE, ease: 'out-back' },
      ],
    },
    // A loop: the petals breathe one after another, the core turns once, bobs and swells twice.
    awake: {
      ...petals((i) => [
        { t: 0, share: 1 },
        { t: 0.2 + 0.15 * i, share: 1.08 },
        { t: 0.5 + 0.15 * i, share: 1 },
      ]),
      core: [
        { t: 0, scale: AWAKE_SCALE, translate: RISE, rotate: [0, 0, 0] },
        { t: 0.25, scale: 1.34 },
        { t: 0.5, scale: AWAKE_SCALE, translate: BOB },
        { t: 0.75, scale: 1.34 },
        { t: 1, scale: AWAKE_SCALE, translate: RISE, rotate: [TAU, 0, 0] },
      ],
    },
  },
  build({ m, rng }) {
    // A closed ring: up the outside, over the top, down the inside and back along the floor.
    const ring = lathe(
      [
        [0.95, 0],
        [1.46, 0],
        [1.36, 0.2],
        [1.08, 0.28],
        [0.95, 0.2],
        [0.95, 0],
      ],
      { segments: 12, caps: false },
    ).map(([x, y, z]) => [x, y, z]);
    ring.jitter(rng.fork('rock'), [0.035, 0, 0.035]);
    m.part(ring, { slot: 'rock_dark', node: 'base' });
    m.part(cylinder(1, 0.94, 0.12, 12), { slot: 'rock_dark', node: 'base' });
    m.part(cylinder(0.2, 0.1, 1.2, 6), { slot: 'biomech', node: 'base' });

    for (const [node, { yaw }] of Object.entries(PETALS)) {
      m.part(shellPatch(BUD, 0.7, 4, 0.08).rotate(yaw), { slot: 'shell', node });
      for (const band of [
        [
          [1.0, 0.46],
          [1.06, 0.6],
          [1.045, 0.7],
        ],
        [
          [0.93, 1.13],
          [0.85, 1.24],
        ],
      ] as Point2[][])
        m.part(shellPatch(band, 0.72, 4, 0.1).rotate(yaw), { slot: 'biomech', node });
    }
    m.part(icosphere(0.4).translate(CORE), { slot: 'glow_energy', node: 'core' });
  },
});
