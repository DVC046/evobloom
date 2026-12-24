// The results (docs/game/13-ui-ux.md#results): a sample won run handed to the flow store shows its facts, what is new
// one by one, the Insight counted up and its species, renamed by touch or by keys; the pseudo-locale fits.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const WON = {
  outcome: 'goal',
  steps: 5890,
  sizeClass: 3,
  mutations: [
    { id: 'propulsion_tail', family: 'mobility', name: 'mutation.propulsion_tail.name', rank: 2 },
    { id: 'reinforced_membrane', family: 'defense', name: 'mutation.reinforced_membrane.name', rank: 1 },
  ],
  killedBy: null,
  energy: 131.5,
  objective: { done: 3, of: 3 },
  discoveries: [
    { id: 'nutrient_cell', kind: 'organism', name: 'organism.nutrient_cell.name' },
    { id: 'propulsion_tail', kind: 'mutation', name: 'mutation.propulsion_tail.name' },
    { id: 'reinforced_membrane', kind: 'mutation', name: 'mutation.reinforced_membrane.name' },
    { id: 'nutrient_bloom', kind: 'event', name: 'event.nutrient_bloom.name' },
  ],
  insight: { gained: 20, total: 26, next: { name: 'research.second_look.name', cost: 30 } },
  species: { id: 'species_1', name: 'Velo-testa media' },
};

async function finish(page: Page): Promise<void> {
  await page.evaluate((result) => {
    const { __game } = window as unknown as {
      __game: { flow: { getState(): { finish(r: unknown): void } } };
    };
    __game.flow.getState().finish(result);
  }, WON);
  await expect(page.getByTestId('result-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
}

/** Scrolls to the end, where what is new shows and the Insight counts up. */
async function toEnd(page: Page): Promise<void> {
  await page.getByTestId('result-discoveries').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('result-discoveries')).toHaveAttribute('data-seen', 'true');
  await page.getByTestId('result-insight').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('result-insight')).toHaveText('+20');
  await expect(page.getByTestId('result-discoveries').getByRole('listitem').last()).toHaveCSS('opacity', '1');
}

/** Nothing of the screen is wider than its place, and every button is whole on the screen. */
async function fits(page: Page): Promise<void> {
  const cut = await page.getByTestId('result').evaluate((root) => {
    const wide = [...root.querySelectorAll<HTMLElement>('*')].filter(
      (e) => !(e instanceof HTMLInputElement) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1,
    );
    const out = [...root.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight || r.height < 44;
    });
    return [...wide, ...out].map((e) => `${e.tagName}.${e.className}`);
  });
  expect(cut).toEqual([]);
}

test('the results of a won run: facts, discoveries, Insight, and the species renamed', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  await game.open();
  await finish(page);
  await expect(page.getByTestId('result-time')).toHaveText('1:38');
  await expect(page.getByTestId('result-objective')).toHaveText('3 / 3');
  await expect(page.getByTestId('result-discoveries').getByRole('listitem')).toHaveCount(4);
  await expect(page.getByTestId('play-again')).toBeFocused();
  await fits(page);
  await shot('results-won');

  const name = page.getByTestId('species-name');
  await expect(name).toHaveValue('Velo-testa media');
  if (hasTouch) await name.tap();
  else await page.keyboard.press('Shift+Tab');
  await expect(name).toBeFocused();
  // Escape takes the typing back and stays on the results.
  await name.fill('Nobody');
  await page.keyboard.press('Escape');
  await expect(name).toHaveValue('Velo-testa media');
  expect(await game.screen()).toBe('result');
  await name.fill('  Old   Bubbles ');
  await page.keyboard.press('Enter');
  await expect(name).toHaveValue('Old Bubbles');

  await toEnd(page);
  await shot('results-won-end');

  if (hasTouch) await page.getByTestId('to-title').tap();
  else await page.keyboard.press('Escape');
  await expect.poll(() => game.screen()).toBe('title');
});

test('the results fit the pseudo-locale', async ({ page, game, shot }) => {
  await game.open({ query: 'lang=qps' });
  await finish(page);
  await fits(page);
  await shot('results-qps');
  await toEnd(page);
  await shot('results-qps-end');
  // Its Research button opens the nodes.
  await page.getByTestId('to-research').click();
  await expect(page.locator('[data-node]').first()).toBeVisible();
});
