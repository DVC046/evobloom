// The Camouflage Skin (docs/game/compendium/creature.md#camouflage-skin): flat irregular patches just above
// the membrane, in `rock_dark` and a darker `membrane`, laid where the other parts leave the skin free (low
// on the flanks, round the top's midline, between the eyes). The client fades the body's membrane towards
// the pool; `fade`: the patches drift a little round the body. Rank II and III add four patches each.
import { defineAsset, type Key, type PolyMesh } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';
import { flat, onSkin } from '../../lib/skin';

/** yaw, up (degrees), radius, slot: rock or the darker skin. */
type Patch = [yaw: number, up: number, r: number, dark: boolean];
/** Between the ring of armour plates and the cells on the core, between the eyes, low beside the tail. */
const RANK_1: Patch[] = [
  [62, 55, 0.065, true],
  [-62, 55, 0.065, true],
  [100, 56, 0.065, false],
  [-100, 56, 0.065, true],
  [138, 54, 0.06, true],
  [-138, 54, 0.06, false],
  [0, 46, 0.06, true],
  [168, 12, 0.05, true],
];
/** Above the eyes, beside the tail, low in a gap of the ring. */
const RANK_2: Patch[] = [
  [25, 58, 0.05, false],
  [-25, 58, 0.05, true],
  [-168, 12, 0.05, true],
  [81, 6, 0.05, true],
];
/** Low in the other gaps, and on the brow. */
const RANK_3: Patch[] = [
  [-81, 6, 0.05, false],
  [120, 6, 0.05, false],
  [-120, 6, 0.05, true],
  [0, 30, 0.045, true],
];
/** Just above the skin, so the facets of the membrane never show through. */
const LIFT = 0.012;
const CORNERS = 7;

/** An irregular round outline: each corner a little in or out, the same every build. */
function blot(r: number, seed: number): PolyMesh {
  const points = Array.from({ length: CORNERS }, (_, i): [number, number] => {
    const a = (TAU * i) / CORNERS;
    const k = 0.78 + 0.3 * (0.5 + 0.5 * dsin(seed * 2.3 + i * 1.9));
    return [r * k * dsin(a), r * k * dcos(a)];
  });
  return flat(points);
}

/** A slow drift one way and back: the patches turn about the body's centre. */
const drift: Key[] = [
  { t: 0.5, rotate: [0.08, 0, 0] },
  { t: 1, rotate: [0, 0, 0] },
];

export const camouflageSkin = defineAsset({
  id: 'camouflage_skin',
  category: 'part',
  socket: 'skin',
  size: [1.04, 0.62, 1.04],
  slots: ['membrane', 'rock_dark'],
  nodes: { patches: [0, 0, 0], rank_2: [0, 0, 0], rank_3: [0, 0, 0] },
  clips: { fade: { patches: drift, rank_2: drift, rank_3: drift } },
  build({ m }) {
    const lay = (patches: Patch[], node: string, from: number) =>
      patches.forEach(([yaw, up, r, dark], i) => {
        const patch = onSkin(blot(r, from + i), yaw, up, LIFT);
        m.part(patch, { slot: dark ? 'rock_dark' : 'membrane', node });
      });
    lay(RANK_1, 'patches', 0);
    lay(RANK_2, 'rank_2', RANK_1.length);
    lay(RANK_3, 'rank_3', RANK_1.length + RANK_2.length);
  },
});
