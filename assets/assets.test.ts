// Every asset (docs/systems/assets.md#the-tests): its folder is in order, each of its variants builds within
// its contract and its category's budget, to the same bytes twice, and its glb reads back as it was built.
// Every part fits its socket on every body, sits on the socket its mutation names, and shows in the outline.
import { readdirSync, readFileSync } from 'node:fs';
import { type Asset, buildAsset, defineAsset, fitProblems, readGlb, toGlb } from '@eb/assetkit';
import {
  buildVariants,
  discoverAssets,
  loadAsset,
  loadSheetLooks,
  pipelinePaths,
  renderView,
  VIEWS,
} from '@eb/pipeline';
import { MATERIAL_SLOTS } from '@eb/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { placeCreature } from './scenes/place';

const { sources, problems } = discoverAssets(pipelinePaths().assets);

it('every folder is assets/<category>/<id>/asset.ts', () => {
  expect(problems).toEqual([]);
});

describe.each(sources)('$category/$id', (source) => {
  it('builds within its budget and contract, to stable bytes that read back as built', async () => {
    const asset = await loadAsset(source);
    const again = buildVariants(asset);
    for (const [i, built] of buildVariants(asset).entries()) {
      const bytes = await toGlb(built);
      expect(await toGlb(again[i] as typeof built)).toEqual(bytes);
      const read = await readGlb(bytes);
      expect(read.info).toEqual(built.info);
      expect(read.triangles).toBe(built.info.stats.triangles);
      expect(read.slots).toEqual(built.info.slots);
      expect(read.animations).toEqual(built.animations);
    }
  });
});

it('every part fits every body', async () => {
  const built = (await Promise.all(sources.map(loadAsset))).flatMap((asset) => buildVariants(asset));
  const infos = built.map(({ info }) => info);
  const parts = infos.filter(({ category }) => category === 'part');
  for (const body of infos.filter(({ category }) => category === 'body'))
    for (const part of parts) expect(fitProblems(body, [part])).toEqual([]);
});

const loadCategory = (category: string) =>
  Promise.all(sources.filter((source) => source.category === category).map(loadAsset));

it('every part names the socket that its mutation does', async () => {
  const folder = new URL('../packages/game-data/data/mutations/', import.meta.url);
  const wanted = new Map<string, string>();
  for (const file of readdirSync(folder)) {
    const { part } = JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
    if (part) wanted.set(part.asset, part.socket);
  }
  const parts = await loadCategory('part');
  expect(parts.length).toBeGreaterThan(0);
  for (const { id, socket } of parts) expect([id, socket]).toEqual([id, wanted.get(id)]);
});

it('every part changes the outline of every body, seen from above at 64 px', async () => {
  const looks = await loadSheetLooks();
  const px = 64;
  /** The pixels a creature covers; every one is framed alike, for its size is declared the same. */
  const outline = (body: Asset, parts: Asset[]): boolean[] => {
    const creature = defineAsset({
      id: 'creature',
      category: 'terrain',
      size: [1.5, 1, 1.5],
      slots: MATERIAL_SLOTS,
      build: ({ m }) => placeCreature(m, body, parts),
    });
    const image = renderView(buildAsset(creature, { strict: false }), VIEWS.top, px, looks, 'solid', false);
    return Array.from(
      { length: px * px },
      (_, i) => image.get(i % px, Math.floor(i / px)) !== looks.ui.panel,
    );
  };
  for (const body of await loadCategory('body')) {
    const bare = outline(body, []);
    for (const part of await loadCategory('part')) {
      const changed = outline(body, [part]).filter((on, i) => on !== bare[i]).length;
      // A share of the bare creature's pixels: with less, it looks like the bare one.
      const share = changed / bare.filter(Boolean).length;
      expect(share, part.id).toBeGreaterThan(0.04);
    }
  }
});
