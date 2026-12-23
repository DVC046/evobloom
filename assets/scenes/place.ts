// Puts whole assets into a scene (docs/systems/assets.md#the-sheet), at rest: a scene has no nodes of its own.
import type { Asset, Parts, Vec3 } from '@eb/assetkit';
import { Rng } from '@eb/shared';

/** Adds one asset at a point, turned about +Y; `variant` null for an asset without any. */
export function place(m: Parts, asset: Asset, variant: string | null, at: Vec3, yaw = 0) {
  const placed: Parts = {
    part(poly, { slot }) {
      m.part(poly.rotate(yaw).translate(at), { slot });
      return placed;
    },
  };
  const stream = variant === null ? asset.id : `${asset.id}/${variant}`;
  asset.build({ m: placed, rng: new Rng(`asset/${stream}`), variant });
}

/** A body with parts on its sockets, its origin at `at`. For sockets that point their usual way. */
export function placeCreature(m: Parts, body: Asset, parts: readonly Asset[], at: Vec3 = [0, 0, 0]) {
  place(m, body, null, at);
  for (const part of parts) {
    const socket = part.socket && body.sockets[part.socket];
    if (!socket) throw new Error(`${body.id} has no socket for ${part.id}`);
    place(m, part, null, [at[0] + socket.at[0], at[1] + socket.at[1], at[2] + socket.at[2]]);
  }
}
