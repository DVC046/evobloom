// The round primitives (docs/systems/assets.md#the-kernel): the icosphere, whose facets are all about
// one size (no pinched poles, unlike a lathe), and the blob, the squashed sphere most living things
// start from. Only + − × ÷ and square roots, so builds are byte-stable.
import { PolyMesh } from './poly';
import { add, normalize, scale, type Vec3 } from './vec';

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO_POINTS: readonly Vec3[] = [
  [-1, PHI, 0],
  [1, PHI, 0],
  [-1, -PHI, 0],
  [1, -PHI, 0],
  [0, -1, PHI],
  [0, 1, PHI],
  [0, -1, -PHI],
  [0, 1, -PHI],
  [PHI, 0, -1],
  [PHI, 0, 1],
  [-PHI, 0, -1],
  [-PHI, 0, 1],
];
const ICO_FACES: readonly (readonly [number, number, number])[] = [
  [0, 11, 5],
  [0, 5, 1],
  [0, 1, 7],
  [0, 7, 10],
  [0, 10, 11],
  [1, 5, 9],
  [5, 11, 4],
  [11, 10, 2],
  [10, 7, 6],
  [7, 1, 8],
  [3, 9, 4],
  [3, 4, 2],
  [3, 2, 6],
  [3, 6, 8],
  [3, 8, 9],
  [4, 9, 5],
  [2, 4, 11],
  [6, 2, 10],
  [8, 6, 7],
  [9, 8, 1],
];
/** 5,120 triangles: already past every simple budget. */
const MAX_DETAIL = 4;

/**
 * A sphere of near-equal triangles, centred on the origin: 20 × 4^detail of them (20, 80, 320). From
 * detail 1 on it has a point on each axis, so it reaches exactly `radius` along x, y and z.
 */
export function icosphere(radius: number, detail = 1): PolyMesh {
  if (!Number.isInteger(detail) || detail < 0 || detail > MAX_DETAIL)
    throw new Error(`an icosphere's detail is a whole number from 0 to ${MAX_DETAIL}, not ${detail}`);
  const points = ICO_POINTS.map(normalize);
  let faces = ICO_FACES.map((f) => [f[0], f[1], f[2]] as [number, number, number]);
  for (let level = 0; level < detail; level++) {
    const middles = new Map<string, number>();
    const middle = (a: number, b: number): number => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let index = middles.get(key);
      if (index === undefined) {
        index = points.length;
        middles.set(key, index);
        points.push(normalize(add(points[a] as Vec3, points[b] as Vec3)));
      }
      return index;
    };
    faces = faces.flatMap(([a, b, c]): [number, number, number][] => {
      const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
      return [
        [a, ab, ca],
        [b, bc, ab],
        [c, ca, bc],
        [ab, bc, ca],
      ];
    });
  }
  return new PolyMesh(
    points.map((p) => scale(p, radius)),
    faces,
  );
}

export interface BlobOptions {
  /** From the floor to the top (default 1.5 × the radius: a squashed sphere). */
  height?: number;
  /** How high its widest point sits, as a fraction of the height (default 0.4: it sags a little). */
  belly?: number;
  /** As the icosphere's, from 1 (default 2: 320 triangles). */
  detail?: number;
}

/** A squashed sphere standing on y = 0, exactly 2 × `radius` wide and deep and `height` tall. */
export function blob(radius: number, options: BlobOptions = {}): PolyMesh {
  const height = options.height ?? radius * 1.5;
  const belly = options.belly ?? 0.4;
  const detail = options.detail ?? 2;
  if (!(belly > 0 && belly < 1)) throw new Error(`a blob's belly is between 0 and 1, not ${belly}`);
  if (detail < 1) throw new Error('a blob has at least detail 1: below it, it would not rest on the floor');
  const below = height * belly;
  const above = height - below;
  return icosphere(1, detail).map(([x, y, z]) => [
    x * radius,
    below + y * (y < 0 ? below : above),
    z * radius,
  ]);
}
