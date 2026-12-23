// The algae frond (docs/game/compendium/pool.md#algae-frond): one tall thin cone that sways. Decoration only.
import { cone, defineAsset } from '@eb/assetkit';

export const algaeFrond = defineAsset({
  id: 'algae_frond',
  category: 'prop',
  size: [0.3, 0.9, 0.3],
  slots: ['algae'],
  nodes: { stem: [0, 0, 0] },
  motion: { stem: { kind: 'sway', period: 3.4, amount: 0.12 } },
  build({ m }) {
    m.part(cone(0.13, 0.9, 5), { slot: 'algae', node: 'stem' });
  },
});
