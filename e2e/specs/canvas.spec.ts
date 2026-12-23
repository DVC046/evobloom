// The game canvas on the development field: every material slot under the game's light and camera, within
// the draw-call budget, on each screen class and on the WebGL 2 fallback.
import { expect, test } from '../fixtures/test';

test('the field is drawn within the draw-call budget, and ?perf tells its cost', async ({
  page,
  game,
  shot,
  gl,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ query: 'field&perf' });
  const { backend } = await game.renderer();
  expect(gl === 'webgl2' ? ['webgl2'] : ['webgpu', 'webgl2']).toContain(backend);
  await expect.poll(async () => (await game.renderer()).frameMs, { timeout: 30_000 }).toBeGreaterThan(0);
  const { calls, budget } = await game.renderer();
  // Two draws a batch (the picture and its shadow) at the least: the field really is all there.
  expect(calls).toBeGreaterThan(50);
  expect(calls).toBeLessThanOrEqual(budget);
  await expect(page.getByTestId('perf')).toContainText(`${calls}`);
  await shot('canvas-field');
});

test('a grown creature is seen from further away', async ({ page, game, shot }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ query: 'field=5' });
  await game.renderer();
  await shot('canvas-field-grown');
});
