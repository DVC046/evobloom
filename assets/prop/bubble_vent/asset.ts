// The bubble vent (docs/game/compendium/pool.md#bubble-vent): a small chimney of rock with a dim light deep in
// its throat, too small to be taken for food. Decoration only; its bubbles are an effect.
import { cylinder, defineAsset, lathe } from '@eb/assetkit';

const HEIGHT = 0.4;

export const bubbleVent = defineAsset({
  id: 'bubble_vent',
  category: 'prop',
  size: [0.6, HEIGHT, 0.6],
  slots: ['rock_dark', 'glow_bio'],
  build({ m, rng }) {
    const chimney = lathe(
      [
        [0.27, 0],
        [0.2, 0.14],
        [0.14, HEIGHT - 0.03],
        [0.08, HEIGHT - 0.03],
        [0.06, 0.22],
      ],
      { segments: 7 },
    ).jitter(rng.fork('lumps'), 0.02);
    m.part(
      chimney.map(([x, y, z]) => [x, Math.max(0, y), z]),
      { slot: 'rock_dark' },
    );
    m.part(cylinder(0.035, 0.035, 0.02, 5).translate([0, 0.235, 0]), { slot: 'glow_bio' });
  },
});
