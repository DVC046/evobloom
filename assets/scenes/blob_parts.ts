// The Blob with its parts (pnpm asset blob_parts): bare and with each part alone (first row), all six at
// ranks I, II and III (second), all six at rank III at every size class (third). Do the parts sit on it, does
// each show, and do they keep clear of one another? Never built.
import { readFileSync } from 'node:fs';
import { type Asset, defineAsset } from '@eb/assetkit';
import { primitiveBlob } from '../body/primitive_blob/asset';
import { absorptionPores } from '../part/absorption_pores/asset';
import { camouflageSkin } from '../part/camouflage_skin/asset';
import { electricMembrane } from '../part/electric_membrane/asset';
import { propulsionTail } from '../part/propulsion_tail/asset';
import { regenerativeCells } from '../part/regenerative_cells/asset';
import { reinforcedMembrane } from '../part/reinforced_membrane/asset';
import { placeCreature } from './place';

const PARTS: readonly Asset[] = [
  propulsionTail,
  reinforcedMembrane,
  absorptionPores,
  regenerativeCells,
  electricMembrane,
  camouflageSkin,
];

/** The Blob's radius at each size class, from its data: it is 0.5 at class 1. */
const RADII: number[] = JSON.parse(
  readFileSync(new URL('../../packages/game-data/data/bodies/primitive_blob.json', import.meta.url), 'utf8'),
).radius;
const SCALES = RADII.map((r) => r / (RADII[0] as number));

const GAP = 0.5;
/** How wide a creature with every part is at scale 1, with room. */
const ROOM = 1.4;
/** Each x of a row of creatures at their scales, side by side, `GAP` apart, round the middle. */
function row(scales: readonly number[]): number[] {
  const width = scales.reduce((sum, s) => sum + ROOM * s, 0) + GAP * (scales.length - 1);
  let x = -width / 2;
  return scales.map((s) => {
    const at = x + (ROOM / 2) * s;
    x += ROOM * s + GAP;
    return at;
  });
}
const widthOf = (xs: number[], last: number) => 2 * ((xs[xs.length - 1] as number) + (ROOM / 2) * last);

const singles = row(Array(PARTS.length + 1).fill(1));
const ranks = row([1, 1, 1]);
const classes = row(SCALES);
const BIG = SCALES[SCALES.length - 1] as number;
const Z = [-(ROOM + GAP), 0, ROOM + GAP + (ROOM / 2) * (BIG - 1)];

export const blobParts = defineAsset({
  id: 'blob_parts',
  category: 'terrain',
  size: [
    Math.max(widthOf(singles, 1), widthOf(classes, BIG)),
    0.84 * BIG + 0.3,
    2 * ((Z[2] as number) + (ROOM / 2) * BIG),
  ],
  slots: [
    'membrane',
    'core',
    'eye',
    'eye_dark',
    'flesh',
    'shell',
    'glow_bio',
    'biomech',
    'glow_energy',
    'rock_dark',
  ],
  build({ m }) {
    const looks = [[], ...PARTS.map((part) => [part])];
    looks.forEach((parts, i) => {
      placeCreature(m, primitiveBlob, parts, [singles[i] as number, 0, Z[0] as number]);
    });
    ranks.forEach((x, i) => {
      placeCreature(m, primitiveBlob, PARTS, [x, 0, Z[1] as number], { rank: i + 1 });
    });
    classes.forEach((x, i) => {
      placeCreature(m, primitiveBlob, PARTS, [x, 0, Z[2] as number], { scale: SCALES[i] as number });
    });
  },
});
