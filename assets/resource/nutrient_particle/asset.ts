// The nutrient particle (docs/game/compendium/pool.md#nutrient-particle): one bobbing glowing mote.
import { defineAsset, icosphere } from '@eb/assetkit';

export const nutrientParticle = defineAsset({
  id: 'nutrient_particle',
  category: 'resource',
  size: [0.3, 0.3, 0.3],
  slots: ['glow_bio'],
  motion: { root: { kind: 'bob', period: 2.4 } },
  build({ m }) {
    m.part(icosphere(0.15, 0).ground(), { slot: 'glow_bio' });
  },
});
