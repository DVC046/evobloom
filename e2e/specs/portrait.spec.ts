// Portraits (docs/systems/pool-scene.md#portraits): `/?portraits` draws fifty at once, for the screenshot and the card's
// bound (M4.C5): under a second with their models there. The first fifty also load and compile them: noted, not
// bounded. The phone's own time is M4.G1's.
import { expect, test } from '../fixtures/test';

test('fifty portraits are drawn within a second', async ({ game, page, shot }, testInfo) => {
  test.setTimeout(60_000);
  await game.open({ query: 'portraits' });
  const sheet = page.getByTestId('portraits');
  await expect(sheet).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
  await expect(sheet.locator('img')).toHaveCount(50);
  const cold = Number(await sheet.getAttribute('data-cold'));
  const warm = Number(await sheet.getAttribute('data-warm'));
  const said = `the first fifty in ${cold.toFixed()} ms, fifty more in ${warm.toFixed()} ms`;
  testInfo.annotations.push({ type: 'portraits', description: said });
  await shot('portraits');
  expect(warm, said).toBeLessThan(1000);
});
