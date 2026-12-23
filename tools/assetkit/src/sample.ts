// The kit's own sample: a small creature that uses each feature once (four slots, moving nodes with
// their pivots, two clips and a motion, a node and a socket of one name, a mirrored part, jitter from a named fork, the blob and
// the icosphere). The kit's tests build it; the pipeline may try itself on it. It is not part of the
// game: no content names it.
import { cone } from './kernel/primitives';
import { blob, icosphere } from './kernel/spheres';
import { defineAsset } from './spec';

export const sample = defineAsset({
  id: 'kit_sample',
  category: 'body',
  size: [1, 0.8, 1],
  slots: ['membrane', 'core', 'shell', 'eye'],
  nodes: { core: [0, 0.34, 0], eyes: [0, 0.5, 0.36] },
  sockets: { top: [0, 0.75, 0], rear: [0, 0.3, -0.48], core: [0, 0.34, 0] },
  clips: {
    idle: {},
    // Eyes shut and a small hop of the whole.
    blink: {
      eyes: [
        { t: 0.3, scale: [1, 0.1, 1] },
        { t: 0.5, scale: 1, ease: 'out-back' },
      ],
      root: [
        { t: 0.4, translate: [0, 0.12, 0] },
        { t: 1, translate: [0, 0, 0], ease: 'bounce' },
      ],
    },
  },
  motion: { core: { kind: 'pulse', period: 1.6, amount: 0.15 } },
  build({ m, rng }) {
    // The skin, a little uneven: x and z only, so it still rests on the floor.
    m.part(blob(0.48, { height: 0.76 }).jitter(rng.fork('skin'), [0.01, 0, 0.01]), { slot: 'membrane' });
    m.part(icosphere(0.14).translate([0, 0.34, 0]), { slot: 'core', node: 'core' });
    // One eye modelled, the other its mirror.
    m.part(icosphere(0.07).translate([0.15, 0.5, 0.36]).symmetric('x'), { slot: 'eye', node: 'eyes' });
    // Two small spikes on the shoulders.
    m.part(cone(0.06, 0.16, 5).translate([0.24, 0.6, -0.1]).symmetric('x'), { slot: 'shell' });
  },
});
