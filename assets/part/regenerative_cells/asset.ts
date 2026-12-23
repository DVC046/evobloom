// The Regenerative Cells (docs/game/compendium/creature.md#regenerative-cells): small glowing cells budding
// round the core inside the membrane, each on a short stalk from the core, none under the top's midline or
// over the eyes, so they show through the skin from above. `mend`: they swell one after another. Rank II
// buds two more, higher up; rank III sends three sparks out towards the skin.
import { defineAsset, icosphere, type Key, lathe, type PolyMesh, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';
import { DEGREE } from '../../lib/skin';

interface Cell {
  yaw: number;
  /** From the core's centre, across and up. */
  out: number;
  up: number;
  r: number;
}

/** On the core's shoulders (it is 0.2 round), clear of the midline, where the top's parts stand. */
const CELLS: Cell[] = [
  { yaw: 65, out: 0.2, up: 0.12, r: 0.065 },
  { yaw: 100, out: 0.21, up: 0.1, r: 0.055 },
  { yaw: 135, out: 0.2, up: 0.12, r: 0.06 },
  { yaw: 245, out: 0.2, up: 0.12, r: 0.06 },
  { yaw: 290, out: 0.21, up: 0.1, r: 0.07 },
];
const RANK_2: Cell[] = [
  { yaw: 268, out: 0.27, up: 0.02, r: 0.05 },
  { yaw: 82, out: 0.27, up: 0.02, r: 0.05 },
];
/** Sparks: yaw, and how far out their tips reach. */
const SPARKS: [number, number][] = [
  [35, 0.4],
  [180, 0.38],
  [325, 0.4],
];

const centre = ({ yaw, out, up }: Cell): Vec3 => [out * dsin(yaw * DEGREE), up, out * dcos(yaw * DEGREE)];

/** A thin piece from the core's centre out to `to`, made along +Y and turned that way. */
function reach(to: Vec3, r: number, tip = r * 0.4): PolyMesh {
  const length = Math.hypot(...to);
  const yaw = Math.atan2(to[0], to[2]);
  const up = Math.asin(to[1] / length);
  return lathe(
    [
      [r, 0],
      [tip, length],
    ],
    { segments: 3 },
  ).rotate(yaw, TAU / 4 - up);
}

const PULSE = 1.35;
/** Each cell swells and settles in its turn. */
function mend(i: number, of: number): Key[] {
  const [from, to] = [i / of, (i + 1) / of];
  const keys: Key[] = [];
  if (from > 0) keys.push({ t: from, scale: 1 });
  keys.push({ t: (from + to) / 2, scale: PULSE, ease: 'out-back' }, { t: to, scale: 1 });
  if (to < 1) keys.push({ t: 1, scale: 1 });
  return keys;
}

export const regenerativeCells = defineAsset({
  id: 'regenerative_cells',
  category: 'part',
  socket: 'core',
  size: [0.72, 0.26, 0.72],
  slots: ['glow_bio', 'flesh'],
  nodes: {
    ...Object.fromEntries(CELLS.map((cell, i) => [`cell_${i + 1}`, centre(cell)])),
    rank_2: [0, 0, 0],
    rank_3: [0, 0, 0],
  },
  clips: { mend: Object.fromEntries(CELLS.map((_, i) => [`cell_${i + 1}`, mend(i, CELLS.length)])) },
  build({ m }) {
    const grow = (cells: Cell[], node: (i: number) => string) =>
      cells.forEach((cell, i) => {
        const at = centre(cell);
        m.part(icosphere(cell.r, 0).translate(at), { slot: 'glow_bio', node: node(i) });
        m.part(reach(at, 0.02), { slot: 'flesh', node: node(i) });
      });
    grow(CELLS, (i) => `cell_${i + 1}`);
    grow(RANK_2, () => 'rank_2');
    for (const [yaw, out] of SPARKS) {
      const to: Vec3 = [out * dsin(yaw * DEGREE), 0.1, out * dcos(yaw * DEGREE)];
      m.part(reach(to, 0.022, 0), { slot: 'glow_bio', node: 'rank_3' });
    }
  },
});
