// The Electric Membrane (docs/game/compendium/creature.md#electric-membrane): a row of three short conductor
// spines on a low base along the top, their tips glowing bulbs. The zigzag arc lies sunk in the base until
// `charge` lifts it between the tips; `discharge` flings it out and sinks it again. Rank II adds two spines
// leaning out at the sides, rank III two more behind them: a crown of seven.
import { defineAsset, type Key, lathe, PolyMesh, prism, type Vec3 } from '@eb/assetkit';
import { SKIN } from '../../lib/skin';

/** The top of the skin at (x, z), from the `top` socket (the apex) down. */
const surface = (x: number, z: number): number =>
  (SKIN[1] as number) *
    Math.sqrt(Math.max(0, 1 - (x / (SKIN[0] as number)) ** 2 - (z / (SKIN[2] as number)) ** 2)) -
  (SKIN[1] as number);

/** Front to back along the midline. */
const ROW = [0.14, 0.02, -0.1];
const NODES = ROW.map((z, i) => ({ node: `node_${i + 1}`, at: [0, surface(0, z), z] as Vec3 }));
/** The arc's rise, from sunk in the base to between the tips. */
const LIFT = 0.11;
const BASE = { half: 0.045, front: 0.2, back: -0.16, below: 0.02, above: 0.015 };

/** A spine standing up from its foot at the origin, the bulb on its tip. */
function spine(height: number, radius: number): { stem: PolyMesh; bulb: PolyMesh } {
  // Open at both ends: the foot is in the skin, the bulb closes the tip.
  const stem = lathe(
    [
      [radius, -0.02],
      [radius * 0.3, height],
    ],
    { segments: 4, caps: false },
  );
  const r = radius * 0.8;
  const bulb = lathe(
    [
      [0, -r],
      [r, 0],
      [0, r],
    ],
    { segments: 4 },
  );
  return { stem, bulb: bulb.translate([0, height, 0]) };
}

/** The arc: a thin zigzag band on the midline from the first tip to the last, both faces drawn, in the base at rest. */
function arc(): PolyMesh {
  const teeth = 6;
  const [front, back] = [ROW[0] as number, ROW[ROW.length - 1] as number];
  const mesh = new PolyMesh();
  for (let i = 0; i <= teeth; i++) {
    const z = front + ((back - front) * i) / teeth;
    const y = (i % 2 ? -1 : 1) * 0.01 + surface(0, z) - 0.002;
    mesh.positions.push([0, y + 0.006, z], [0, y - 0.006, z]);
  }
  for (let i = 0; i < teeth; i++) {
    const [a, b, c, d] = [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2];
    mesh.faces.push([a, b, c, d], [d, c, b, a]);
  }
  return mesh;
}

const up = (t: number, lift: number, scale: Vec3, ease?: Key['ease']): Key => ({
  t,
  translate: [0, lift, 0],
  scale,
  ...(ease ? { ease } : {}),
});

export const electricMembrane = defineAsset({
  id: 'electric_membrane',
  category: 'part',
  socket: 'top',
  size: [0.34, 0.24, 0.4],
  slots: ['biomech', 'glow_energy'],
  nodes: {
    ...Object.fromEntries(NODES.map(({ node, at }) => [node, at])),
    arc: [0, surface(0, ROW[1] as number), ROW[1] as number],
    rank_2: [0, 0, 0],
    rank_3: [0, 0, 0],
  },
  clips: {
    // The tips swell as the charge builds; the arc rises and flickers.
    charge: {
      ...Object.fromEntries(
        NODES.map(({ node }) => [
          node,
          [
            { t: 0.7, scale: 1.12 },
            { t: 1, scale: 1.15 },
          ],
        ]),
      ),
      arc: [
        up(0.25, LIFT, [1, 0.4, 1]),
        up(0.45, LIFT, [1, 1.8, 1]),
        up(0.65, LIFT, [1, 0.6, 1]),
        up(0.85, LIFT, [1, 1.6, 1]),
        up(1, LIFT, [1, 1, 1]),
      ],
    },
    // A flash: the arc jumps out wide, then sinks into the base again.
    discharge: {
      ...Object.fromEntries(
        NODES.map(({ node }) => [
          node,
          [
            { t: 0, scale: 1.15 },
            { t: 0.3, scale: 0.9 },
            { t: 1, scale: 1, ease: 'out-back' },
          ],
        ]),
      ),
      arc: [up(0, LIFT, [1, 1, 1]), up(0.25, LIFT, [1.6, 2.4, 1.6]), up(1, 0, [1, 1, 1])],
    },
  },
  build({ m }) {
    const { half, front, back, below, above } = BASE;
    const outline: [number, number][] = [
      [half * 0.5, front],
      [half, front - 0.05],
      [half, back + 0.05],
      [half * 0.5, back],
      [-half * 0.5, back],
      [-half, back + 0.05],
      [-half, front - 0.05],
      [-half * 0.5, front],
    ];
    const base = prism(outline, below + above).map(([x, y, z]) => [x, y - below + surface(x, z), z] as Vec3);
    m.part(base, { slot: 'biomech' });
    for (const { node, at } of NODES) {
      const { stem, bulb } = spine(0.14, 0.04);
      m.part(stem.translate(at), { slot: 'biomech', node });
      m.part(bulb.translate(at), { slot: 'glow_energy', node });
    }
    m.part(arc(), { slot: 'glow_energy', node: 'arc' });
    // Leaning out at the sides: rank II beside the middle spine, rank III behind them.
    const side = (node: string, z: number, height: number) => {
      for (const s of [1, -1]) {
        const x = s * 0.06;
        const { stem, bulb } = spine(height, 0.032);
        const lay = (mesh: PolyMesh) => mesh.rotate(0, 0, -s * 0.3).translate([x, surface(x, z), z]);
        m.part(lay(stem), { slot: 'biomech', node });
        m.part(lay(bulb), { slot: 'glow_energy', node });
      }
    };
    side('rank_2', 0.08, 0.12);
    side('rank_3', -0.05, 0.1);
  },
});
