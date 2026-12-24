// The kit's rendered pictures beside the stills (docs/systems/assets.md#the-pictures): `pic_biome_pools`, two modules
// of the pool from above with their food, a grazer and the Genesis Node; and `pic_archive_empty`, each organism's
// silhouette from where its portrait is drawn, a mask the client fills (docs/game/compendium/ui-and-audio.md#pictures).
// Committed in the client's kit; pictures.test.ts holds them to what the assets build now, `pnpm -F @eb/assets stills`
// writes them anew.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Asset, buildAsset, defineAsset, type Vec3 } from '@eb/assetkit';
import {
  discoverAssets,
  Image,
  loadAsset,
  loadSheetLooks,
  pipelinePaths,
  REPO,
  renderView,
  type SheetLooks,
  type ViewSpec,
} from '@eb/pipeline';
import { MATERIAL_SLOTS } from '@eb/shared/rules/assets';
import { place } from './scenes/place';

const PICTURES = join(REPO, 'apps', 'client', 'src', 'ui', 'kit', 'pictures');
/** `<biome id>.png`, as wide as two of its height. */
export const BIOMES_DIR = join(PICTURES, 'biomes');
/** `<organism id>.png`: white where the organism is, its edge soft. */
export const ORGANISMS_DIR = join(PICTURES, 'organisms');

/** The biome card is as wide as the phone: twice its CSS size on a 2× screen, a little less. */
export const BIOME_PX = 480;
/** An Archive entry's square. */
export const SILHOUETTE_PX = 128;

/** Down on the pool as the game's camera looks, a little steeper. */
const POOL_VIEW: ViewSpec = { label: 'biome', projection: 'perspective', yaw: 0, pitch: 58, fov: 24 };
/** The two modules, west to east: a garden opening onto the Genesis Node's chamber. */
const POOL_MODULES = ['pools_garden_a', 'pools_goal_a'];
/** The share of the scene's box the picture frames: the floor fills the band, the outer walls cut. */
const POOL_FIT = 0.62;
/** Where the camera looks, east of the join: the Node in the right third. */
const POOL_LOOK: Vec3 = [2.5, 0, 0.5];
/** The portrait's own angle (rendering/portrait/drawer.ts: three's yaw 125° is ours 55°), without perspective. */
const SILHOUETTE_VIEW: ViewSpec = { label: 'silhouette', projection: 'orthographic', yaw: 55, pitch: 35 };
/** The box the view frames against the organism's bounds: smaller comes closer (the box's diagonal is more than it shows). */
const SILHOUETTE_FIT = 0.78;

const DATA = join(REPO, 'packages', 'game-data', 'data');
const jsonIn = <T>(kind: string): T[] =>
  readdirSync(join(DATA, kind))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(DATA, kind, f), 'utf8')) as T);

export interface Picture {
  id: string;
  image: Image;
}

async function assets() {
  const { sources } = discoverAssets(pipelinePaths().assets);
  const byId = new Map(sources.map((s) => [s.id, s]));
  return (id: string): Promise<Asset> => {
    const source = byId.get(id);
    if (!source) throw new Error(`no asset '${id}'`);
    return loadAsset(source);
  };
}

/** What the module letters put on the floor besides rock; an organism's spawn is a grazer here. */
const MARKS: Record<string, string> = {
  n: 'nutrient_particle',
  a: 'algae_cluster',
  c: 'energy_crystal',
  r: 'rare_matter',
  g: 'genesis_node',
  o: 'floating_grazer',
};

/** The pool's picture: the modules side by side, the empty ground transparent. */
export async function renderBiomePicture(): Promise<Picture> {
  const looks = await loadSheetLooks();
  const asset = await assets();
  const [silt, rock, shoal, frond] = await Promise.all(
    ['silt_floor', 'rock_block', 'silt_shoal', 'algae_frond'].map(asset),
  );
  const marks = Object.fromEntries(
    await Promise.all(Object.entries(MARKS).map(async ([k, id]) => [k, await asset(id)] as const)),
  ) as Record<string, Asset>;
  const modules = POOL_MODULES.map(
    (id) =>
      (JSON.parse(readFileSync(join(DATA, 'modules', `${id}.json`), 'utf8')) as { cells: string[] }).cells,
  );
  const size = modules[0]?.length ?? 16;
  const tile = (silt as Asset).size[0];
  const width = size * modules.length;
  const scene = defineAsset({
    id: 'pic_biome_pools',
    category: 'terrain',
    size: [width * POOL_FIT, 0.5, size * POOL_FIT],
    slots: MATERIAL_SLOTS,
    build({ m, rng }) {
      const pick = rng.fork('pieces');
      const any = (a: Asset, x: number, z: number, turn = true) => {
        const variant = a.variants.length ? pick.pick(a.variants) : null;
        const at: Vec3 = [x - width / 2 - POOL_LOOK[0], 0, z - size / 2 - POOL_LOOK[2]];
        place(m, a, variant, at, { yaw: turn ? (pick.int(0, 3) * Math.PI) / 2 : 0 });
      };
      modules.forEach((cells, i) => {
        const west = i * size;
        const rockAt = (x: number, z: number) => cells[z]?.[x] === '#';
        for (let z = 0; z < size; z += tile)
          for (let x = 0; x < size; x += tile) any(silt as Asset, west + x + tile / 2, z + tile / 2);
        cells.forEach((row, z) => {
          [...row].forEach((cell, x) => {
            const mark = marks[cell];
            if (cell === '#') any(rock as Asset, west + x + 0.5, z + 0.5);
            else if (cell === '~') any(shoal as Asset, west + x + 0.5, z + 0.5, false);
            else if (mark) any(mark, west + x + 0.5, z + 0.5, cell !== 'g');
            else if ((rockAt(x - 1, z) || rockAt(x, z - 1)) && pick.chance(0.3))
              any(frond as Asset, west + x + 0.5, z + 0.5);
          });
        });
      });
    },
  });
  const square = renderView(buildAsset(scene, { strict: false }), POOL_VIEW, BIOME_PX, looks, 'solid', false);
  const image = new Image(BIOME_PX, BIOME_PX / 2);
  const top = BIOME_PX / 4;
  for (let y = 0; y < image.height; y++)
    for (let x = 0; x < BIOME_PX; x++) {
      const c = square.get(x, y + top);
      if (c === looks.ui.panel) image.data.fill(0, (y * BIOME_PX + x) * 4, (y * BIOME_PX + x) * 4 + 4);
      else image.set(x, y, c);
    }
  return { id: 'primordial_pools', image };
}

/** Every slot white and lit by itself, the ground black: how bright a pixel is, is how much of it the organism covers. */
function maskLooks(looks: SheetLooks): SheetLooks {
  const white = { color: 0xffffff, glow: 1 };
  return {
    slots: Object.fromEntries(MATERIAL_SLOTS.map((s) => [s, white])) as SheetLooks['slots'],
    ui: { ...looks.ui, panel: 0 },
  };
}

/** The membrane is drawn see-through over the ground: a pixel this bright is covered. */
const COVERED = 0.6;

/** Every organism's silhouette, in id order, each framed close round its own bounds. */
export async function renderSilhouettes(): Promise<Picture[]> {
  const looks = maskLooks(await loadSheetLooks());
  const asset = await assets();
  const organisms = jsonIn<{ id: string; asset: string }>('organisms');
  return Promise.all(
    organisms.map(async ({ id, asset: model }) => {
      const a = await asset(model);
      const framed = (at: Vec3, size: Vec3) =>
        buildAsset(
          defineAsset({
            id: 'silhouette',
            category: 'terrain',
            size,
            slots: MATERIAL_SLOTS,
            build: ({ m }) => place(m, a, a.variants[0] ?? null, at),
          }),
          { strict: false },
        );
      const { min, max } = framed([0, 0, 0], [1, 1, 1]).info.stats.bounds;
      const size = [0, 1, 2].map((k) => ((max[k] as number) - (min[k] as number)) * SILHOUETTE_FIT) as Vec3;
      const mid = (k: number) => ((min[k] as number) + (max[k] as number)) / 2;
      const at: Vec3 = [-mid(0), size[1] / 2 - mid(1), -mid(2)];
      const drawn = renderView(framed(at, size), SILHOUETTE_VIEW, SILHOUETTE_PX, looks, 'solid', false);
      const image = new Image(SILHOUETTE_PX, SILHOUETTE_PX);
      for (let i = 0; i < SILHOUETTE_PX * SILHOUETTE_PX; i++) {
        const c = drawn.get(i % SILHOUETTE_PX, Math.floor(i / SILHOUETTE_PX));
        const lit = Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255) / 255;
        image.data.fill(255, i * 4, i * 4 + 3);
        image.data[i * 4 + 3] = Math.round(255 * Math.min(1, lit / COVERED));
      }
      return { id, image };
    }),
  );
}
