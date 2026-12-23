// The modular creature (ADR 0015; docs/systems/pool-scene.md#the-creature-and-the-pool): `/?creatures` shows
// every set of the six parts on the body, eight a page, swimming through a round of their clips. A sheet of
// screenshots to look at, and what the creature with the most parts costs, within its draw calls.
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
