// Rare organic matter (docs/game/compendium/pool.md#rare-organic-matter): a spiral shell that rises to its
// middle, with a glowing seam between its turns, slowly turning.
import { defineAsset, PolyMesh, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

const TURNS = 2.25;
/** How far the spiral moves out in one turn. */
const PITCH = 0.09;
const START = 0.03;
/** Moves the uneven spiral's box onto the origin. */
const CENTRE: Vec3 = [-0.038, 0, 0.012];

/** A three-sided tube along the spiral; `shift` moves it out, `thick` is its half width at a turn. */
function spiral(
  from: number,
  to: number,
  steps: number,
  shift: number,
  thick: (turn: number) => number,
): PolyMesh {
  const mesh = new PolyMesh();
  for (let i = 0; i <= steps; i++) {
    const turn = from + ((to - from) * i) / steps;
    const r = START + PITCH * turn + shift;
    const w = thick(turn);
    const low = 0.16 * (1 - turn / TURNS);
    const at = (radius: number, y: number): Vec3 => [
      radius * dsin(TAU * turn) + CENTRE[0],
      y,
      radius * dcos(TAU * turn) + CENTRE[2],
    ];
    mesh.positions.push(at(r - w, low), at(r + w, low), at(r, low + 2 * w));
  }
  for (let i = 0; i < steps; i++)
    for (let k = 0; k < 3; k++) {
      const a = 3 * i + k;
      const b = 3 * i + ((k + 1) % 3);
      mesh.faces.push([a, b, b + 3, a + 3]);
    }
  mesh.faces.push([2, 1, 0], [3 * steps, 3 * steps + 1, 3 * steps + 2]);
  return mesh.volume() < 0 ? flipped(mesh) : mesh;
}

function flipped(mesh: PolyMesh): PolyMesh {
  mesh.faces = mesh.faces.map((face) => face.slice().reverse());
  return mesh;
}

export const rareMatter = defineAsset({
  id: 'rare_matter',
  category: 'resource',
  size: [0.6, 0.35, 0.6],
  slots: ['shell', 'glow_rare'],
  motion: { root: { kind: 'spin', period: 8 } },
  build({ m }) {
    m.part(
      spiral(0, TURNS, 12, 0, (turn) => 0.026 + 0.014 * turn),
      { slot: 'shell' },
    );
    m.part(
      spiral(0.1, TURNS - 1, 6, PITCH / 2, () => 0.026),
      { slot: 'glow_rare' },
    );
  },
});
