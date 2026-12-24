// Every module of the pool side by side, by role, with its food and the Genesis Node on their marks
// (pnpm asset pool_modules --view top): to see what the text grids make. Never built.
import { readdirSync, readFileSync } from 'node:fs';
import { type Asset, defineAsset, type Vec3 } from '@eb/assetkit';
import { algaeCluster } from '../resource/algae_cluster/asset';
import { energyCrystal } from '../resource/energy_crystal/asset';
import { nutrientParticle } from '../resource/nutrient_particle/asset';
import { rareMatter } from '../resource/rare_matter/asset';
import { genesisNode } from '../structure/genesis_node/asset';
import { rockBlock } from '../terrain/rock_block/asset';
import { siltFloor } from '../terrain/silt_floor/asset';
import { siltShoal } from '../terrain/silt_shoal/asset';
import { place } from './place';

const DIR = new URL('../../packages/game-data/data/modules/', import.meta.url);
const modules = readdirSync(DIR)
  .sort()
  .map((file) => (JSON.parse(readFileSync(new URL(file, DIR), 'utf8')) as { cells: string[] }).cells);
const COLS = 5;
const ROWS = Math.ceil(modules.length / COLS);
const SIZE = 16;
const STEP = SIZE + 1;
const TILE = siltFloor.size[0];
const MARKS: Record<string, Asset> = {
  n: nutrientParticle,
  a: algaeCluster,
  c: energyCrystal,
  r: rareMatter,
  g: genesisNode,
};
const LOOKS: Asset[] = [siltFloor, rockBlock, siltShoal, ...Object.values(MARKS)];

export const poolModules = defineAsset({
  id: 'pool_modules',
  category: 'terrain',
  size: [COLS * STEP, genesisNode.size[1], ROWS * STEP],
  slots: [...new Set(LOOKS.flatMap((a) => a.slots))],
  build({ m, rng }) {
    const pick = rng.fork('pieces');
    modules.forEach((cells, i) => {
      const west = (i % COLS) * STEP - (COLS * STEP) / 2 + 0.5;
      const north = Math.floor(i / COLS) * STEP - (ROWS * STEP) / 2 + 0.5;
      const any = (asset: Asset, x: number, z: number, turn = true) => {
        const at: Vec3 = [west + x, 0, north + z];
        const variant = asset.variants.length ? pick.pick(asset.variants) : null;
        place(m, asset, variant, at, { yaw: turn ? (pick.int(0, 3) * Math.PI) / 2 : 0 });
      };
      for (let z = 0; z < SIZE; z += TILE)
        for (let x = 0; x < SIZE; x += TILE) any(siltFloor, x + TILE / 2, z + TILE / 2);
      cells.forEach((row, z) => {
        [...row].forEach((cell, x) => {
          const mark = MARKS[cell];
          if (cell === '#') any(rockBlock, x + 0.5, z + 0.5);
          else if (cell === '~') any(siltShoal, x + 0.5, z + 0.5, false);
          else if (mark) any(mark, x + 0.5, z + 0.5);
        });
      });
    });
  },
});
