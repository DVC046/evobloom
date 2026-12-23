// The Blob bare, with each part and with all of them (pnpm asset blob_parts): do the parts sit on it, and does
// each change its outline? Never built.
import { defineAsset } from '@eb/assetkit';
import { primitiveBlob } from '../body/primitive_blob/asset';
import { absorptionPores } from '../part/absorption_pores/asset';
import { propulsionTail } from '../part/propulsion_tail/asset';
import { reinforcedMembrane } from '../part/reinforced_membrane/asset';
import { placeCreature } from './place';

const PARTS = [propulsionTail, reinforcedMembrane, absorptionPores];
const LOOKS = [[], ...PARTS.map((part) => [part]), PARTS];
const COLUMNS = 3;
const STEP = 1.9;

export const blobParts = defineAsset({
  id: 'blob_parts',
  category: 'terrain',
  size: [COLUMNS * STEP, 1, 2 * STEP],
  slots: ['membrane', 'core', 'eye', 'eye_dark', 'flesh', 'shell', 'glow_bio'],
  build({ m }) {
    LOOKS.forEach((parts, i) => {
      const x = ((i % COLUMNS) - (COLUMNS - 1) / 2) * STEP;
      const z = (Math.floor(i / COLUMNS) - 0.5) * STEP;
      placeCreature(m, primitiveBlob, parts, [x, 0, z]);
    });
  },
});
