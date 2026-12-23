// The Primitive Blob (docs/game/compendium/creature.md#the-primitive-blob): a flattened icosphere, a
// faceted core inside it and two eyes on the front-top. Squash and stretch are the client's (ADR 0016),
// so the clips stay small; `dissolve` is the only one that does not end at rest.
import { defineAsset, icosphere, type Vec3 } from '@eb/assetkit';

/** The body's half height: its centre, and where the side sockets sit. */
const MID = 0.42;
const EYE: Vec3 = [0.2, 0.63, 0.32];

export const primitiveBlob = defineAsset({
  id: 'primitive_blob',
  category: 'body',
  size: [1, 2 * MID, 1],
  slots: ['membrane', 'core', 'eye', 'eye_dark'],
  nodes: {
    body: [0, MID, 0],
    core: [0, MID, 0],
    eye_l: EYE,
    eye_r: [-EYE[0], EYE[1], EYE[2]],
  },
  sockets: {
    top: [0, 2 * MID, 0],
    rear: [0, MID, -0.5],
    front: [0, MID, 0.5],
    left: [0.5, MID, 0],
    right: [-0.5, MID, 0],
    under: [0, 0, 0],
    skin: [0, MID, 0],
    core: [0, MID, 0],
  },
  clips: {
    // A slow breath.
    idle: {
      body: [
        { t: 0.5, scale: [1.03, 0.96, 1.03] },
        { t: 1, scale: 1 },
      ],
      core: [
        { t: 0.5, scale: 1.08 },
        { t: 1, scale: 1 },
      ],
    },
    // One stroke: narrow and long, then round again.
    swim: {
      body: [
        { t: 0.35, scale: [0.93, 0.97, 1.07] },
        { t: 0.75, scale: [1.04, 1, 0.96] },
        { t: 1, scale: 1 },
      ],
      core: [
        { t: 0.35, translate: [0, 0, -0.05] },
        { t: 0.75, translate: [0, 0, 0.03] },
        { t: 1, translate: [0, 0, 0] },
      ],
    },
    // The front dimples in round the food and springs back; the eyes ride on it.
    feed: {
      body: [
        { t: 0.35, scale: [1.06, 0.98, 0.82], translate: [0, 0, -0.08] },
        { t: 1, scale: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
      eye_l: [
        { t: 0.35, translate: [0.01, 0, -0.12] },
        { t: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
      eye_r: [
        { t: 0.35, translate: [-0.01, 0, -0.12] },
        { t: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
    },
    // 10 % smaller, the eyes squinting.
    hurt: {
      root: [
        { t: 0.2, scale: 0.9 },
        { t: 0.6, scale: 0.9 },
        { t: 1, scale: 1, ease: 'out-back' },
      ],
      eye_l: [
        { t: 0.2, scale: [1.1, 0.3, 1] },
        { t: 0.7, scale: [1.1, 0.3, 1] },
        { t: 1, scale: 1 },
      ],
      eye_r: [
        { t: 0.2, scale: [1.1, 0.3, 1] },
        { t: 0.7, scale: [1.1, 0.3, 1] },
        { t: 1, scale: 1 },
      ],
    },
    // The core flares, then the body swells after it.
    evolve: {
      core: [
        { t: 0.4, scale: 1.7, ease: 'out-back' },
        { t: 0.7, scale: 1.6 },
        { t: 1, scale: 1 },
      ],
      body: [
        { t: 0.2, scale: 0.94 },
        { t: 0.6, scale: 1.15, ease: 'out-back' },
        { t: 1, scale: 1 },
      ],
    },
    // The membrane sinks and spreads flat, the core shrinks away, the eyes close. It stays so.
    dissolve: {
      body: [
        { t: 0.25, scale: [0.95, 1.06, 0.95], translate: [0, 0.02, 0] },
        { t: 1, scale: [1.4, 0.12, 1.4], translate: [0, -0.37, 0] },
      ],
      core: [
        { t: 0.25, scale: 1 },
        { t: 1, scale: 0.2, translate: [0, -0.37, 0] },
      ],
      eye_l: [
        { t: 0.25, scale: 1 },
        { t: 0.8, scale: [0.6, 0.05, 0.6], translate: [0.05, -0.55, 0.06] },
      ],
      eye_r: [
        { t: 0.25, scale: 1 },
        { t: 0.8, scale: [0.6, 0.05, 0.6], translate: [-0.05, -0.55, 0.06] },
      ],
    },
  },
  build({ m }) {
    m.part(icosphere(1).scale([0.5, MID, 0.5]).translate([0, MID, 0]), { slot: 'membrane', node: 'body' });
    m.part(icosphere(0.2).translate([0, MID, 0]), { slot: 'core', node: 'core' });
    for (const [node, side] of [
      ['eye_l', 1],
      ['eye_r', -1],
    ] as const) {
      const at: Vec3 = [side * EYE[0], EYE[1], EYE[2]];
      m.part(icosphere(0.12).translate(at), { slot: 'eye', node });
      // The pupil looks ahead and up, to be seen from the camera above.
      m.part(icosphere(0.075).translate([at[0], at[1] + 0.05, at[2] + 0.055]), { slot: 'eye_dark', node });
    }
  },
});
