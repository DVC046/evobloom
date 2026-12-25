// The Spore Drifter (docs/game/compendium/organisms.md#spore-drifter): a squat cap on a stalk, four puffs
// standing out round its rim. `swell` is its warning: the whole outline grows and the puffs are pushed out.
// It ends in the pose `burst` starts from; `regrow` takes it from the flat end of `burst` back to rest as its cloud
// thins (M5.B2: it popped back in one frame).
import { cylinder, defineAsset, dome, icosphere, merge, type Vec3 } from '@eb/assetkit';

const RIM = 0.3;
const PUFF = 0.17;
const MIDDLE: Vec3 = [0, RIM + 0.04, 0];
/** How far the warning grows it. */
const SWOLLEN = 1.4;

export const sporeDrifter = defineAsset({
  id: 'spore_drifter',
  category: 'organism',
  size: [1.4, 0.76, 1.4],
  slots: ['spore', 'flesh', 'glow_danger'],
  nodes: { body: [0, 0, 0], cap: [0, RIM, 0], puffs: MIDDLE },
  clips: {
    drift: {
      root: [
        { t: 0.25, rotate: [0.06, 0.04, 0.05] },
        { t: 0.75, rotate: [-0.06, -0.04, -0.05] },
        { t: 1, rotate: [0, 0, 0] },
      ],
      cap: [
        { t: 0.5, scale: [1.05, 0.92, 1.05] },
        { t: 1, scale: 1 },
      ],
    },
    // Two gulps, then full.
    swell: {
      root: [
        { t: 0.3, scale: 1.2, ease: 'out-back' },
        { t: 0.5, scale: 1.16 },
        { t: 0.8, scale: SWOLLEN, ease: 'out-back' },
        { t: 1, scale: SWOLLEN },
      ],
      cap: [
        { t: 0.8, scale: [0.95, 1.25, 0.95] },
        { t: 1, scale: [0.95, 1.25, 0.95] },
      ],
      puffs: [
        { t: 0.8, scale: [1.2, 1.3, 1.2] },
        { t: 1, scale: [1.2, 1.3, 1.2] },
      ],
    },
    burst: {
      root: [
        { t: 0, scale: SWOLLEN },
        { t: 0.25, scale: [1.6, 0.35, 1.6] },
        { t: 1, scale: [1.3, 0.2, 1.3] },
      ],
      cap: [
        { t: 0, scale: [0.95, 1.25, 0.95] },
        { t: 0.25, scale: 1 },
        { t: 1, scale: 1 },
      ],
      puffs: [
        { t: 0, scale: [1.2, 1.3, 1.2] },
        { t: 0.25, scale: 0.01 },
        { t: 1, scale: 0.01 },
      ],
    },
    // From the end of `burst` back to the rest `drift` starts from: it rises, overshoots a little, the puffs bud.
    regrow: {
      root: [
        { t: 0, scale: [1.3, 0.2, 1.3] },
        { t: 0.7, scale: [0.94, 1.08, 0.94], ease: 'out-back' },
        { t: 1, scale: 1 },
      ],
      cap: [
        { t: 0, scale: 1 },
        { t: 1, scale: 1 },
      ],
      puffs: [
        { t: 0, scale: 0.01 },
        { t: 0.4, scale: 0.01 },
        { t: 1, scale: 1, ease: 'out-back' },
      ],
    },
  },
  build({ m }) {
    m.part(cylinder(0.18, 0.26, RIM + 0.02, 8), { slot: 'flesh', node: 'body' });
    const cap = dome(0.48, { height: 0.46, segments: 10, rings: 3 }).translate([0, RIM, 0]);
    m.part(cap, { slot: 'spore', node: 'cap' });
    const out = 0.7 - PUFF;
    const puff = (x: number, z: number) => icosphere(PUFF).translate([x, MIDDLE[1], z]);
    m.part(merge(puff(out, 0), puff(-out, 0), puff(0, out), puff(0, -out)), {
      slot: 'glow_danger',
      node: 'puffs',
    });
  },
});
