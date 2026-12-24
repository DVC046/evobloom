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

/** The share of what a part shows alone that it must still show with all the others. */
const KEPT = 0.8;
/**
 * Hidden: another part changes the pixel by more than this in a channel (of 255). Less is the edge of a
 * neighbour sharing the pixel, or a part seen through the translucent membrane behind another.
 */
const HIDDEN = 40;
const apart = (a: number, b: number) =>
  [16, 8, 0].some((k) => Math.abs(((a >> k) & 255) - ((b >> k) & 255)) > HIDDEN);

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

const PX = 64;
/** The most two organisms' outlines may share of what they cover together. */
const ALIKE = 0.75;

it('every organism has its own outline from above at 64 px, with size and colour left out', async () => {
  const looks = await loadSheetLooks();
  const outlines = (await loadCategory('organism')).map((organism) => {
    // Drawn larger, then framed by its longer side in 64 px: being bigger does not tell it apart.
    const big = 4 * PX;
    const image = renderView(buildAsset(organism), VIEWS.top, big, looks, 'solid', false);
    const on = (x: number, y: number) =>
      x >= 0 && y >= 0 && x < big && y < big && image.get(x, y) !== looks.ui.panel;
    const [xs, ys]: [number[], number[]] = [[], []];
    for (let y = 0; y < big; y++)
      for (let x = 0; x < big; x++)
        if (on(x, y)) {
          xs.push(x);
          ys.push(y);
        }
    const [left, right] = [xs.reduce((a, b) => Math.min(a, b)), xs.reduce((a, b) => Math.max(a, b)) + 1];
    const [top, bottom] = [ys[0] as number, (ys.at(-1) as number) + 1];
    const step = Math.max(right - left, bottom - top) / PX;
    const framed = Array.from({ length: PX * PX }, (_, i) =>
      on(
        Math.floor((left + right) / 2 + ((i % PX) + 0.5 - PX / 2) * step),
        Math.floor((top + bottom) / 2 + (Math.floor(i / PX) + 0.5 - PX / 2) * step),
      ),
    );
    return { id: organism.id, framed };
  });
  expect(outlines.length).toBeGreaterThan(1);
  const shares = outlines.flatMap((a, i) =>
    outlines.slice(i + 1).map((b) => {
      const both = a.framed.filter((own, k) => own && b.framed[k]).length;
      const either = a.framed.filter((own, k) => own || b.framed[k]).length;
      return { pair: `${a.id} and ${b.id}`, share: both / either };
    }),
  );
  if (process.env.EB_SHARES) console.log(shares.map((s) => `${s.pair}: ${s.share.toFixed(2)}`).join('\n'));
  expect(shares.filter(({ share }) => !(share < ALIKE))).toEqual([]);
});

/** Parts that stand out at the sides: they change the outline from above; the others only the look. */
const AROUND = new Set(['rear', 'front', 'left', 'right']);

/** A creature seen from `view` at 64 px, each pixel's colour; every one is framed alike, for its size is declared the same. */
async function picture() {
  const looks = await loadSheetLooks();
  return (view: keyof typeof VIEWS, body: Asset, parts: readonly Asset[], rank?: number): number[] => {
    const creature = defineAsset({
      id: 'creature',
      category: 'terrain',
      size: [1.5, 1, 1.5],
      slots: MATERIAL_SLOTS,
      build: ({ m }) => placeCreature(m, body, parts, [0, 0, 0], rank === undefined ? {} : { rank }),
    });
    const image = renderView(buildAsset(creature, { strict: false }), VIEWS[view], PX, looks, 'solid', false);
    return Array.from({ length: PX * PX }, (_, i) => image.get(i % PX, Math.floor(i / PX)));
  };
}

it('every part shows on every body, seen from above at 64 px', async () => {
  const draw = await picture();
  const panel = (await loadSheetLooks()).ui.panel;
  for (const body of await loadCategory('body')) {
    const bare = draw('top', body, []);
    const covered = bare.filter((c) => c !== panel).length;
    for (const part of await loadCategory('part')) {
      const seen = draw('top', body, [part]);
      const changed = AROUND.has(part.socket ?? '')
        ? seen.filter((c, i) => (c !== panel) !== (bare[i] !== panel)).length
        : seen.filter((c, i) => c !== bare[i]).length;
      // A share of the bare creature's pixels: with less, it looks like the bare one.
      expect(changed / covered, part.id).toBeGreaterThan(0.04);
    }
  }
});

it('every combination of the parts keeps each in sight at 64 px, at every rank', async () => {
  const draw = await picture();
  const parts = await loadCategory('part');
  const shares: string[] = [];
  const hidden: string[] = [];
  for (const body of await loadCategory('body'))
    for (const view of ['top', 'game'] as const)
      for (const rank of [1, 2, 3]) {
        const bare = draw(view, body, [], rank);
        const all = draw(view, body, parts, rank);
        for (const part of parts) {
          // What the part shows alone, and how much of it all the others leave as it was. Adding parts only
          // hides more, so all six together are the worst of every combination.
          const alone = draw(view, body, [part], rank);
          const own = alone.flatMap((c, i) => (c !== bare[i] ? [i] : []));
          const kept = own.filter((i) => !apart(all[i] as number, alone[i] as number)).length / own.length;
          const line = `${part.id} on ${body.id} at rank ${rank} from ${view}: ${kept.toFixed(2)} in sight`;
          shares.push(line);
          if (!(kept > KEPT)) hidden.push(line);
        }
      }
  if (process.env.EB_SHARES) console.log(shares.join('\n'));
  expect(hidden).toEqual([]);
});
