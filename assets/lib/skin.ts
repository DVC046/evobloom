// Where things lie on the Primitive Blob (docs/game/compendium/creature.md): its skin as an ellipsoid round
// the `skin` and `core` sockets, and the pieces parts lay on it. Shared by the parts that hug the body.
import { PolyMesh, type Vec3 } from '@eb/assetkit';
import { dcos, dsin, TAU } from '@eb/shared';

/** The Blob's half axes, from its centre (the `skin` and `core` sockets). */
export const SKIN: Vec3 = [0.5, 0.42, 0.5];
export const DEGREE = TAU / 360;

/** The way out of the skin `yaw` degrees from the front and `up` above level, as a unit vector. */
export function outward(yaw: number, up: number): Vec3 {
  const [a, e] = [yaw * DEGREE, up * DEGREE];
  return [dsin(a) * dcos(e), dsin(e), dcos(a) * dcos(e)];
}

/** The point of the skin that way, `lift` beyond it. */
export function skinPoint(yaw: number, up: number, lift = 0): Vec3 {
  const n = outward(yaw, up);
  const k = n.map((v, i) => v * (SKIN[i] as number)) as Vec3;
  const l = Math.sqrt(k[0] * k[0] + k[1] * k[1] + k[2] * k[2]);
  return k.map((v, i) => (v * (SKIN[i] as number)) / l + (n[i] as number) * lift) as Vec3;
}

/** Lays a piece made around +Y (its foot at the origin) on the skin, facing out `yaw` and `up` degrees. */
export function onSkin(piece: PolyMesh, yaw: number, up: number, lift = 0): PolyMesh {
  return piece.rotate(yaw * DEGREE, TAU / 4 - up * DEGREE).translate(skinPoint(yaw, up, lift));
}

/** One flat polygon of `[x, z]` points in the XZ plane, facing +Y whichever way they run. */
export function flat(points: readonly [number, number][], y = 0): PolyMesh {
  const mesh = new PolyMesh(points.map(([x, z]) => [x, y, z] as Vec3));
  let twice = 0;
  points.forEach(([x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length] as [number, number];
    twice += z * nx - x * nz;
  });
  const order = points.map((_, i) => i);
  mesh.faces.push(twice > 0 ? order : order.reverse());
  return mesh;
}

/** A regular polygon of `sides` corners, radius `r`, as points for `flat`. */
export const ring = (sides: number, r: number, turn = 0): [number, number][] =>
  Array.from({ length: sides }, (_, i) => {
    const a = turn + (TAU * i) / sides;
    return [r * dsin(a), r * dcos(a)];
  });
