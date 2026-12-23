// Puts whole assets into a scene (docs/systems/assets.md#the-sheet), at rest: a scene has no nodes of its own.
import type { Asset, Parts, Vec3 } from '@eb/assetkit';
import { Rng } from '@eb/shared';
import { nodeRank } from '@eb/shared/rules/assets';

export interface Placing {
  /** Turned about +Y. */
  yaw?: number;
  /** Grown about its origin. */
  scale?: number;
  /** A part's rank: what its `rank_<n>` nodes add above it is left out (assets.md#ranks). Default: all. */
  rank?: number;
}

/** Adds one asset at a point; `variant` null for an asset without any. */
export function place(m: Parts, asset: Asset, variant: string | null, at: Vec3, how: Placing = {}) {
  const { yaw = 0, scale = 1, rank = Number.POSITIVE_INFINITY } = how;
  const placed: Parts = {
    part(poly, { slot, node }) {
      if (nodeRank(node ?? 'root') > rank) return placed;
      m.part(poly.scale(scale).rotate(yaw).translate(at), { slot });
      return placed;
    },
  };
  const stream = variant === null ? asset.id : `${asset.id}/${variant}`;
  asset.build({ m: placed, rng: new Rng(`asset/${stream}`), variant });
}

/** A body with parts on its sockets, its origin at `at`. For sockets that point their usual way. */
export function placeCreature(
  m: Parts,
  body: Asset,
  parts: readonly Asset[],
  at: Vec3 = [0, 0, 0],
  { scale = 1, rank }: Omit<Placing, 'yaw'> = {},
) {
  place(m, body, null, at, { scale });
  for (const part of parts) {
    const socket = part.socket && body.sockets[part.socket];
    if (!socket) throw new Error(`${body.id} has no socket for ${part.id}`);
    const [x, y, z] = socket.at.map((v) => v * scale);
    place(m, part, null, [at[0] + (x as number), at[1] + (y as number), at[2] + (z as number)], {
      scale,
      ...(rank === undefined ? {} : { rank }),
    });
  }
}
