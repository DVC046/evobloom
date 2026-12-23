// A whole 16 × 16 module from the pool kit (pnpm asset pool_module): silt under everything, a rock on each
// wall cell, some fronds beside the rocks. To see that the pieces join: a gap shows the panel behind.
// The cells are the game's own module; its other letters (food, organisms) are not drawn. Never built.
import { readFileSync } from 'node:fs';
import { type Asset, defineAsset, type Parts, type Vec3 } from '@eb/assetkit';
import { Rng } from '@eb/shared';
import { algaeFrond } from '../prop/algae_frond/asset';
import { rockBlock } from '../terrain/rock_block/asset';
import { siltFloor } from '../terrain/silt_floor/asset';

const MODULE = new URL('../../packages/game-data/data/modules/pools_basin_a.json', import.meta.url);
const { cells } = JSON.parse(readFileSync(MODULE, 'utf8')) as { cells: string[] };
const SIZE = cells.length;
const TILE = siltFloor.size[0];
const isRock = (x: number, z: number) => cells[z]?.[x] === '#';

/** Adds one asset at a point, turned, at rest: a scene has no nodes of its own. */
function place(m: Parts, asset: Asset, variant: string | null, at: Vec3, yaw: number) {
  const placed: Parts = {
    part(poly, { slot }) {
      m.part(poly.rotate(yaw).translate(at), { slot });
      return placed;
    },
  };
  const stream = variant === null ? asset.id : `${asset.id}/${variant}`;
  asset.build({ m: placed, rng: new Rng(`asset/${stream}`), variant });
}

export const poolModule = defineAsset({
  id: 'pool_module',
  category: 'terrain',
  size: [SIZE, rockBlock.size[1], SIZE],
  slots: ['silt', 'rock', 'rock_dark', 'algae'],
  build({ m, rng }) {
    const pick = rng.fork('pieces');
    const any = (asset: Asset, at: Vec3) => {
      const variant = asset.variants.length ? pick.pick(asset.variants) : null;
      place(m, asset, variant, at, (pick.int(0, 3) * Math.PI) / 2);
    };
    const middle = (i: number, step: number) => (i + 0.5) * step - SIZE / 2;
    for (let z = 0; z < SIZE / TILE; z++)
      for (let x = 0; x < SIZE / TILE; x++) any(siltFloor, [middle(x, TILE), 0, middle(z, TILE)]);
    for (let z = 0; z < SIZE; z++)
      for (let x = 0; x < SIZE; x++) {
        const at: Vec3 = [middle(x, 1), 0, middle(z, 1)];
        if (isRock(x, z)) any(rockBlock, at);
        else if ((isRock(x - 1, z) || isRock(x, z - 1)) && pick.chance(0.3)) any(algaeFrond, at);
      }
  },
});
