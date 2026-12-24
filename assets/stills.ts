// The mutation cards' pictures (docs/systems/assets.md#the-stills): each mutation's part on the start body
// at rank III, from three quarters above, the body a pale silhouette and the part in its colours, on a
// transparent ground. A rendered still shown until the portrait is drawn (docs/systems/pool-scene.md#portraits); committed in
// the client's kit. stills.test.ts holds them to what the parts build now; `pnpm -F @eb/assets stills`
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
  type ViewSpec,
} from '@eb/pipeline';
import { MATERIAL_SLOTS } from '@eb/shared/rules/assets';
import { placeCreature } from './scenes/place';

/** Where the stills live, `<mutation id>.png`. */
export const STILLS_DIR = join(REPO, 'apps', 'client', 'src', 'ui', 'kit', 'pictures');
/** Square, twice the size it is shown at on the card (a 2× screen). */
export const STILL_PX = 128;

/** From the right side and a little behind, above: the front, the rear and the top all show. */
const VIEW: ViewSpec = { label: 'card', projection: 'perspective', yaw: 70, pitch: 35, fov: 24 };
/** Another part changes a channel by more than this (of 255): the pixel is the part's. */
const PART = 24;
/** The body's silhouette: white this opaque, over the card's own colour. */
const SILHOUETTE = 0.2;
/** The part at its full growth: what it becomes reads better small than its first rank. */
const RANK = 3;
/** The declared box against the creature's bounds: smaller frames it closer. */
const FIT = 0.66;

const DATA = join(REPO, 'packages', 'game-data', 'data');
const readJson = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const jsonIn = (kind: string) =>
  readdirSync(join(DATA, kind))
    .filter((f) => f.endsWith('.json'))
    .map((f) => readJson(join(DATA, kind, f)));

export interface Still {
  mutation: string;
  image: Image;
}

const apart = (a: number, b: number) =>
  [16, 8, 0].some((k) => Math.abs(((a >> k) & 255) - ((b >> k) & 255)) > PART);

/** Every mutation's still, in id order. */
export async function renderStills(): Promise<Still[]> {
  const looks = await loadSheetLooks();
  const { sources } = discoverAssets(pipelinePaths().assets);
  const byId = new Map(sources.map((s) => [s.id, s]));
  const asset = async (id: string): Promise<Asset> => {
    const source = byId.get(id);
    if (!source) throw new Error(`no asset '${id}'`);
    return loadAsset(source);
  };
  // The start body; one body until the full release.
  const bodies = jsonIn('bodies') as { id: string }[];
  const body = await asset((bodies[0] as { id: string }).id);
  const mutations = (jsonIn('mutations') as { id: string; part: { asset: string } }[]).sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const parts = await Promise.all(mutations.map((m) => asset(m.part.asset)));

  const creature = (on: readonly Asset[], at: Vec3, size: Vec3) =>
    buildAsset(
      defineAsset({
        id: 'still',
        category: 'terrain',
        size,
        slots: MATERIAL_SLOTS,
        build: ({ m }) => placeCreature(m, body, on, at, { rank: RANK }),
      }),
      { strict: false },
    );
  // One size for every still, round the body with all the parts on; each is centred on its own part.
  const bounds = (on: readonly Asset[]) => creature(on, [0, 0, 0], [1, 1, 1]).info.stats.bounds;
  const all = bounds(parts);
  const size = [0, 1, 2].map((k) => ((all.max[k] as number) - (all.min[k] as number)) * FIT) as Vec3;
  const draw = (on: readonly Asset[], at: Vec3) =>
    renderView(creature(on, at, size), VIEW, STILL_PX, looks, 'solid', false);
  const luma = (c: number) =>
    (((c >> 16) & 255) * 0.2126 + ((c >> 8) & 255) * 0.7152 + (c & 255) * 0.0722) / 255;
  return mutations.map((m, k) => {
    const part = [parts[k] as Asset];
    const { min, max } = bounds(part);
    const mid = (j: number) => ((min[j] as number) + (max[j] as number)) / 2;
    const at: Vec3 = [-mid(0), size[1] / 2 - mid(1), -mid(2)];
    // The body alone in the same frame: what the part changes is the part.
    const bare = draw([], at);
    const full = draw(part, at);
    const image = new Image(STILL_PX, STILL_PX);
    image.data.fill(0);
    for (let y = 0; y < STILL_PX; y++)
      for (let x = 0; x < STILL_PX; x++) {
        const before = bare.get(x, y);
        const after = full.get(x, y);
        const i = (y * STILL_PX + x) * 4;
        if (apart(before, after) && after !== looks.ui.panel) image.set(x, y, after);
        else if (before !== looks.ui.panel) {
          // The body in white, its light kept as how opaque it is.
          image.data.fill(255, i, i + 3);
          image.data[i + 3] = Math.round(255 * SILHOUETTE * (0.6 + 0.8 * luma(before)));
        }
      }
    return { mutation: m.id, image };
  });
}
