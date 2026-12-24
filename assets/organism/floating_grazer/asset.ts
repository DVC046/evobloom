// The Floating Grazer (docs/game/compendium/organisms.md#floating-grazer): a broad low dome, a ridge of a
// sail along its back and four tendrils that reach out from under its front, so its front reads from above.
import { cone, defineAsset, dome, icosphere, merge, type Vec3 } from '@eb/assetkit';
import { TAU } from '@eb/shared';

const RIM = 0.16;
const TOP = 0.7;
/** The dome lies a little back: the tendrils reach the front of the size. */
const BACK = -0.28;
const SAIL: Vec3 = [0, TOP - 0.1, BACK - 0.05];
const TENDRILS: Vec3 = [0, RIM + 0.06, 0.25];

export const floatingGrazer = defineAsset({
  id: 'floating_grazer',
  category: 'organism',
  size: [2, 1, 2],
  slots: ['membrane', 'flesh', 'eye'],
  nodes: { body: [0, RIM, BACK], sail: SAIL, tendrils: TENDRILS },
  clips: {
    drift: {
      body: [
        { t: 0.5, scale: [1.03, 0.94, 1.03] },
        { t: 1, scale: 1 },
      ],
      sail: [
        { t: 0.25, rotate: [0.08, 0, 0.3] },
        { t: 0.75, rotate: [-0.08, 0, -0.3] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      tendrils: [
        { t: 0.5, scale: [1, 1, 0.88] },
        { t: 1, scale: 1 },
      ],
    },
    // The front dips to the food, all of it lifted so that nothing sinks into the silt; the tendrils comb
    // left and right and draw the food in.
    graze: {
      root: [
        { t: 0.25, rotate: [0, 0.16, 0], translate: [0, 0.16, 0] },
        { t: 0.8, rotate: [0, 0.16, 0], translate: [0, 0.16, 0] },
        { t: 1, rotate: [0, 0, 0], translate: [0, 0, 0] },
      ],
      tendrils: [
        { t: 0.25, rotate: [0.35, 0, 0], scale: [1.1, 1, 1.2] },
        { t: 0.5, rotate: [-0.35, 0, 0], scale: [1.1, 1, 1.2] },
        { t: 0.8, rotate: [0, 0, 0], scale: [0.75, 1, 0.8] },
        { t: 1, rotate: [0, 0, 0], scale: 1 },
      ],
    },
  },
  build({ m }) {
    const shell = dome(1, { height: TOP - RIM, segments: 12, rings: 3 }).scale([1, 1, 0.7]);
    m.part(shell.translate([0, RIM, BACK]), { slot: 'membrane', node: 'body' });
    const eye = icosphere(0.09).translate([0.36, 0.42, 0.28]);
    m.part(eye.symmetric(), { slot: 'eye', node: 'body' });

    const sail = cone(1, 0.4, 6).scale([0.17, 1, 0.5]).translate(SAIL);
    m.part(sail, { slot: 'flesh', node: 'sail' });

    // Each lies nearly level, its tip on the ground, fanned out from the middle.
    const tendril = (x: number, yaw: number) =>
      cone(0.11, 0.75, 5)
        .rotate(yaw, TAU * 0.2973)
        .translate([x, TENDRILS[1], TENDRILS[2]]);
    m.part(merge(tendril(0.17, 0.08), tendril(0.5, 0.35)).symmetric(), { slot: 'flesh', node: 'tendrils' });
  },
});
