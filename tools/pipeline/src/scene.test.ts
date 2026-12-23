// Scenes (docs/systems/assets.md#the-sheet), tried on the pool's own: a whole module of the kit joins without
// a gap, and neighbouring rocks leave no silt between them.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BuiltAsset, buildAsset } from '@eb/assetkit';
import { beforeAll, describe, expect, it } from 'vitest';
import { discoverAssets, findScene, loadScene } from './discover';
import { loadSheetLooks, type SheetLooks } from './looks';
import { pipelinePaths, REPO } from './paths';
import { Camera, VIEWS } from './raster';
import { drawSceneSheet } from './sheet';
import { renderView } from './view';

const root = pipelinePaths().assets;
const MODULE = join(REPO, 'packages/game-data/data/modules/pools_basin_a.json');
const { cells } = JSON.parse(readFileSync(MODULE, 'utf8')) as { cells: string[] };
let built: BuiltAsset;
let looks: SheetLooks;
beforeAll(async () => {
  built = buildAsset(await loadScene(findScene(root, 'pool_module') as string, 'pool_module'), {
    strict: false,
  });
  looks = await loadSheetLooks();
});

describe('a scene', () => {
  it('is found by its id and is no asset of the game', async () => {
    expect(findScene(root, 'no_such_scene')).toBeNull();
    const { sources, problems } = discoverAssets(root);
    expect(problems).toEqual([]);
    expect(sources.map(({ id }) => id)).not.toContain('pool_module');
    await expect(loadScene(join(root, 'scenes', 'pool_module.ts'), 'other')).rejects.toThrow(
      "exactly one defineAsset(...) with the id 'other'",
    );
  });

  it('breaks no contract but the budget, which it does not have', () => {
    expect(built.problems).toHaveLength(2);
    for (const problem of built.problems) expect(problem).toMatch(/budget$/);
  });

  it('has no gap: from the top, no pixel of the module shows the panel behind it', () => {
    const px = 480;
    const top = renderView(built, VIEWS.top, px, looks, 'solid', false);
    const seen: [number, number][] = [];
    for (let y = 0; y < px; y++)
      for (let x = 0; x < px; x++) if (top.get(x, y) !== looks.ui.panel) seen.push([x, y]);
    const side = (k: 0 | 1) => {
      const at = seen.map((p) => p[k]).sort((a, b) => a - b);
      return (at.at(-1) as number) - (at[0] as number) + 1;
    };
    expect(side(0)).toBeGreaterThan(px / 2);
    expect(side(1)).toBe(side(0));
    expect(seen).toHaveLength(side(0) * side(1));
  });

  it('shows no silt between two rocks side by side', () => {
    const px = 960;
    const top = renderView(built, VIEWS.top, px, looks, 'solid', false);
    const camera = new Camera(VIEWS.top, [0, 0.6, 0], 0.5 * Math.hypot(16, 1.2, 16) * 1.12, px, px);
    // The rocks are bluer than green, the silt greener than blue.
    const isSilt = (rgb: number) => ((rgb >> 8) & 255) > (rgb & 255);
    const siltAt = (x: number, z: number) => {
      const [u, v] = camera.project([x - 8, 0, z - 8]);
      return isSilt(top.get(Math.floor(u), Math.floor(v)));
    };
    const rock = (x: number, z: number) => cells[z]?.[x] === '#';
    expect(siltAt(8.5, 8.5)).toBe(!rock(8, 8));
    const open: string[] = [];
    let joins = 0;
    for (let z = 0; z < 16; z++)
      for (let x = 0; x < 16; x++)
        for (const [dx, dz] of [
          [1, 0],
          [0, 1],
        ] as const) {
          if (!rock(x, z) || !rock(x + dx, z + dz)) continue;
          joins++;
          for (let t = 0.1; t < 0.95; t += 0.05)
            if (siltAt(x + dx + t * dz, z + dz + t * dx)) open.push(`${x},${z} ${dx ? 'x' : 'z'}`);
        }
    expect(joins).toBeGreaterThan(40);
    expect(open).toEqual([]);
  });

  it('draws one sheet, the game view and the top', () => {
    const sheet = drawSceneSheet(built, looks);
    expect([sheet.width, sheet.height]).toEqual([984, 536]);
  });
});
