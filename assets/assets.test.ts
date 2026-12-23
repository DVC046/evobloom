// Every asset (docs/systems/assets.md#the-tests): its folder is in order, each of its variants builds within
// its contract and its category's budget, to the same bytes twice, and its glb reads back as it was built.
// Every part fits its socket on every body.
import { fitProblems, readGlb, toGlb } from '@eb/assetkit';
import { buildVariants, discoverAssets, loadAsset, pipelinePaths } from '@eb/pipeline';
import { describe, expect, it } from 'vitest';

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
