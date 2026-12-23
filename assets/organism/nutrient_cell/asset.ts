// The Nutrient Cell (docs/game/compendium/organisms.md#nutrient-cell): a jelly bead with a bright seed. One
// node cannot pinch in two, so the second cell waits as the tiny `bud` hidden in the nucleus; `divide`
// draws it out to +X, and the first cell ends at rest where it was.
import { defineAsset, icosphere, type Vec3 } from '@eb/assetkit';

const RADIUS = 0.35;
const HALF = 0.28;
const SEED = 0.13;
/** The bud at rest, as a share of a whole cell: small enough to hide in the nucleus. */
const BUD = 0.25;
const MIDDLE: Vec3 = [0, HALF, 0];

export const nutrientCell = defineAsset({
  id: 'nutrient_cell',
  category: 'organism',
  size: [2 * RADIUS, 2 * HALF, 2 * RADIUS],
  slots: ['membrane', 'glow_bio'],
  nodes: { body: MIDDLE, nucleus: MIDDLE, bud: MIDDLE },
  clips: {
    drift: {
      body: [
        { t: 0.25, scale: [1.06, 0.95, 0.96] },
        { t: 0.75, scale: [0.96, 1.03, 1.06] },
        { t: 1, scale: 1 },
      ],
      nucleus: [
        { t: 0.25, translate: [0.03, 0, 0.01] },
        { t: 0.75, translate: [-0.02, 0.01, -0.02] },
        { t: 1, translate: [0, 0, 0] },
      ],
    },
    // Longer, a peanut, a thin waist, two.
    divide: {
      body: [
        { t: 0.3, scale: [1.25, 0.9, 0.9], translate: [0.05, 0, 0] },
        { t: 0.7, scale: [1.08, 0.95, 0.95], translate: [0, 0, 0] },
        { t: 1, scale: 1, translate: [0, 0, 0], ease: 'out-back' },
      ],
      nucleus: [
        { t: 0.3, translate: [-0.05, 0, 0] },
        { t: 1, translate: [0, 0, 0] },
      ],
      bud: [
        { t: 0.3, scale: 2.8, translate: [0.2, 0, 0] },
        { t: 0.7, scale: [4.3, 3.8, 3.8], translate: [0.55, 0, 0] },
        { t: 1, scale: 1 / BUD, translate: [0.74, 0, 0], ease: 'out-back' },
      ],
    },
  },
  build({ m }) {
    const cell = (share: number) =>
      icosphere(1)
        .scale([RADIUS * share, HALF * share, RADIUS * share])
        .translate(MIDDLE);
    m.part(cell(1), { slot: 'membrane', node: 'body' });
    m.part(icosphere(SEED).translate(MIDDLE), { slot: 'glow_bio', node: 'nucleus' });
    m.part(cell(BUD), { slot: 'membrane', node: 'bud' });
    m.part(icosphere(SEED * BUD).translate(MIDDLE), { slot: 'glow_bio', node: 'bud' });
  },
});
