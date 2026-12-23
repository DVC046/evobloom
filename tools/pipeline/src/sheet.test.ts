import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Asset, buildAsset } from '@eb/assetkit';
import { beforeAll, describe, expect, it } from 'vitest';
import { encodePng } from './image';
import { loadSheetLooks, type SheetLooks } from './looks';
import { REPO } from './paths';
import { Camera, VIEWS } from './raster';
import { drawSheet } from './sheet';
import { renderView } from './view';

let sample: Asset;
let looks: SheetLooks;
beforeAll(async () => {
  const file = pathToFileURL(join(REPO, 'tools', 'assetkit', 'src', 'sample.ts')).href;
  sample = ((await import(file)) as { sample: Asset }).sample;
  looks = await loadSheetLooks();
});

describe('the camera', () => {
  it('puts the target in the middle; the game view looks from the front and above', () => {
    const cam = new Camera(VIEWS.game, [0, 0, 0], 1, 100, 100);
    const [cx, cy] = cam.project([0, 0, 0]);
    expect(cx).toBeCloseTo(50);
    expect(cy).toBeCloseTo(50);
    expect(cam.project([1, 0, 0])[0]).toBeGreaterThan(50);
    expect(cam.project([0, 1, 0])[1]).toBeLessThan(50);
    // Nearer the eye: the front.
    expect(cam.project([0, 0, 0.5])[2]).toBeLessThan(cam.project([0, 0, -0.5])[2]);
  });
});

describe('the sheet', () => {
  it('draws the model over the panel, in the same bytes every time', () => {
    const built = buildAsset(sample);
    const view = renderView(built, VIEWS.front, 120, looks);
    expect(view.get(60, 60)).not.toBe(looks.ui.panel);
    expect(view.get(2, 2)).toBe(looks.ui.panel);
    const a = encodePng(drawSheet({ built }, looks));
    expect(encodePng(drawSheet({ built }, looks)).equals(a)).toBe(true);
  });

  it('lists the problems of a broken build in the problem colour', () => {
    const built = buildAsset({ ...sample, size: [2, 2, 2] }, { strict: false });
    expect(built.problems.length).toBeGreaterThan(0);
    const sheet = drawSheet({ built }, looks);
    let red = 0;
    for (let y = 0; y < sheet.height; y++)
      for (let x = sheet.width / 2; x < sheet.width; x++) if (sheet.get(x, y) === looks.ui.problem) red++;
    expect(red).toBeGreaterThan(100);
  });
});
