// The modular creature (ADR 0015; docs/systems/pool-scene.md#the-creature-and-the-pool): `/?creatures` shows
// every set of the six parts on the body, eight a page, swimming through a round of their clips. A sheet of
// screenshots to look at, what the creature with the most parts costs, within its draw calls, and a film of the
// first page: the bare body beside each part alone, each moving by its build (docs/systems/pool-scene.md#the-creature-and-the-pool).
import { film } from '../fixtures/film';
import { expect, test } from '../fixtures/test';

/** 64 sets of the six parts, eight a page. */
const PAGES = 8;

async function sheet(game: { open(o: { query: string }): Promise<void> }, query: string) {
  await game.open({ query });
}

for (const rank of [1, 3])
  test(`every set of the parts on the body, at rank ${rank}`, async ({ game, page, shot }, testInfo) => {
    test.setTimeout(180_000);
    for (let p = 0; p < PAGES; p++) {
      await sheet(game, `creatures=${p}&rank=${rank}`);
      await expect(page.getByTestId('creature-sheet')).toHaveAttribute('data-ready', 'true', {
        timeout: 30_000,
      });
      await page.waitForTimeout(500);
      await shot(`creatures-${rank}-${p}`);
      const creature = await game.creature();
      for (const part of creature.parts) {
        expect(part.placeholder, part.asset).toBe(false);
        expect(part.calls, part.asset).toBeLessThanOrEqual(creature.partBudget);
      }
      expect(creature.calls).toBeLessThanOrEqual(creature.budget);
      if (p === PAGES - 1) {
        expect(creature.parts).toHaveLength(6);
        testInfo.annotations.push({ type: 'all six: draw calls', description: JSON.stringify(creature) });
      }
    }
  });

test('the sheet holds still with reduced motion', async ({ game, page, shot }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await sheet(game, `creatures=${PAGES - 1}&rank=3`);
  await expect(page.getByTestId('creature-sheet')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await page.waitForTimeout(500);
  await shot('creatures-still');
});

test('the bare body and each part alone move each their own way', async ({ game, page, shot }) => {
  test.setTimeout(90_000);
  // Twice as wide as high: four across, two down, a square of the film round each half.
  await page.setViewportSize({ width: 1000, height: 500 });
  for (const [half, x] of [
    ['left', 0.25],
    ['right', 0.75],
  ] as const) {
    await sheet(game, 'creatures=0&rank=3');
    await expect(page.getByTestId('creature-sheet')).toHaveAttribute('data-ready', 'true', {
      timeout: 30_000,
    });
    // One round of the script (6 s), a moment every 12 frames.
    const strip = await film(page, 32, 12, async () => {}, { x, y: 0.5, side: 1, from: 0 });
    expect(strip.drawn).toBe(32);
    await shot(`creatures-feel-${half}`, strip);
  }
});
