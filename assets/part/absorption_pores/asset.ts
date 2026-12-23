// The Absorption Pores (docs/game/compendium/creature.md#absorption-pores): a piece of a ring that hugs the
// front of the body below the eyes, and six pores fanned out from it, wider at their glowing mouths.
import { defineAsset, type Key, lathe, PolyMesh, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

/** The body's radius: the ring turns around its centre, this far behind the socket. */
const BODY = 0.5;
const DEGREE = TAU / 360;
/** Half the ring's arc. */
const HALF = 26 * DEGREE;
const PORES = 6;

const onRing = (yaw: number, r = BODY): Vec3 => [r * dsin(yaw), 0, r * dcos(yaw) - BODY];

/** A tube along the ring's arc, closed at both ends. */
function arc(tube: number, steps: number, sides: number): PolyMesh {
  const mesh = new PolyMesh();
  for (let i = 0; i <= steps; i++) {
    const yaw = -HALF + (2 * HALF * i) / steps;
    for (let j = 0; j < sides; j++) {
      const a = (TAU * j) / sides;
      const [x, , z] = onRing(yaw, BODY + tube * dcos(a));
      mesh.positions.push([x, tube * dsin(a), z]);
    }
  }
  const at = (i: number, j: number) => i * sides + (j % sides);
  for (let i = 0; i < steps; i++)
    for (let j = 0; j < sides; j++) mesh.faces.push([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
  const cap = Array.from({ length: sides }, (_, j) => j);
  mesh.faces.push(cap, cap.map((j) => at(steps, j)).reverse());
  return mesh;
}

/** The pores from the creature's right to its left: where each stands on the ring, and where it looks. */
const pores = Array.from({ length: PORES }, (_, i) => {
  const side = (2 * i) / (PORES - 1) - 1;
  return { node: `pore_${i + 1}`, at: onRing(side * 21 * DEGREE), yaw: side * 32 * DEGREE, i };
});

const BEATS = 8;
/** Open and closed once a loop, each pore a little after its neighbour. */
const ripple = (i: number): Key[] =>
  Array.from({ length: BEATS + 1 }, (_, k) => ({
    t: k / BEATS,
    scale: 1 + 0.35 * dsin(TAU * ((k % BEATS) / BEATS - i / PORES)),
  }));

export const absorptionPores = defineAsset({
  id: 'absorption_pores',
  category: 'part',
  socket: 'front',
  size: [0.6, 0.14, 0.26],
  slots: ['flesh', 'glow_bio'],
  nodes: { ring: [0, 0, 0], ...Object.fromEntries(pores.map(({ node, at }) => [node, at])) },
  clips: { drink: Object.fromEntries(pores.map(({ node, i }) => [node, ripple(i)])) },
  build({ m }) {
    m.part(arc(0.05, 6, 6), { slot: 'flesh', node: 'ring' });
    for (const { node, at, yaw } of pores) {
      const place = (mesh: PolyMesh) => mesh.rotate(yaw, TAU / 4 - 0.2).translate(at);
      const wall = lathe(
        [
          [0.028, 0.02],
          [0.052, 0.15],
        ],
        { segments: 6, caps: false },
      );
      const mouth = lathe(
        [
          [0.052, 0.15],
          [0, 0.165],
        ],
        { segments: 6, caps: false },
      );
      m.part(place(wall), { slot: 'flesh', node });
      m.part(place(mouth), { slot: 'glow_bio', node });
    }
  },
});
