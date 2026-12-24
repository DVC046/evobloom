// The main screen, the collection and the biomes (docs/game/13-ui-ux.md#screens), by touch or by keys: a species renamed
// and made the favourite is still so after a reload, and the main screen shows it.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const species = (n: number, name: string, sizeClass: number, mutations: [string, number][]) => ({
  id: `species_${n}`,
  name,
  body: 'primitive_blob',
  mutations: mutations.map(([id, rank]) => ({ id, rank })),
  sizeClass,
  colour: 'bloom_teal',
  seed: n,
  date: `2026-12-2${n}`,
});
const THREE = [
  species(1, 'Velo-testa media', 3, [
    ['propulsion_tail', 2],
    ['reinforced_membrane', 1],
  ]),
  species(2, 'Volta-umbra magna', 5, [
    ['electric_membrane', 3],
    ['camouflage_skin', 2],
    ['propulsion_tail', 1],
  ]),
  species(3, 'Proto minor', 2, []),
];

/** Gives the saved profile these species, as won runs would have: a later copy of the same save. */
async function giveSpecies(page: Page): Promise<void> {
  await page.evaluate((species) => {
    const copy = JSON.parse(localStorage.getItem('eb.profile') ?? 'null');
    copy.rev += 1;
    copy.profile.species = species;
    localStorage.setItem('eb.profile', JSON.stringify(copy));
  }, THREE);
}

/** Nothing is wider than its place, and every button is wide and tall enough for a thumb. */
async function fits(page: Page, screen: string): Promise<void> {
  const cut = await page.getByTestId(screen).evaluate((root) => {
    const wide = [...root.querySelectorAll<HTMLElement>('*')].filter(
      (e) => !(e instanceof HTMLInputElement) && e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1,
    );
    const out = [...root.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left < 0 || r.right > innerWidth || r.height < 44;
    });
    return [...wide, ...out].map((e) => `${e.tagName}.${e.className}`);
  });
  expect(cut).toEqual([]);
}

/** The main screen with its creature on the stage, and all of it in the window. */
async function mainShows(page: Page, name: string): Promise<void> {
  await expect(page.getByTestId('main-name')).toHaveText(name);
  await expect(page.getByTestId('result-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await fits(page, 'main');
  for (const id of ['main-name', 'play', 'open-archive', 'open-research', 'open-collection', 'open-biomes'])
    await expect(page.getByTestId(id)).toBeInViewport({ ratio: 1 });
}

const drawn = (page: Page, count: number) =>
  expect(page.locator('[data-drawn="true"]')).toHaveCount(count, { timeout: 30_000 });

test('a species renamed and made the favourite is still so after a reload', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  test.setTimeout(120_000);
  const press = async (selector: string) => {
    const button = page.locator(selector);
    if (hasTouch) return button.tap();
    await button.focus();
    await page.keyboard.press('Enter');
  };
  const id = (name: string) => `[data-testid="${name}"]`;
  const card = (n: number) => `[data-species="species_${n}"]`;
  const collection = page.getByTestId('collection');

  // Before the first species: the bare Blob, and an empty collection with a way into a run.
  await game.open();
  await press(id('open-main'));
  await mainShows(page, 'Primitive Blob');
  await shot('main-first');
  await press(id('open-collection'));
  await expect(page.getByTestId('no-species')).toBeVisible();
  await shot('collection-empty');

  await giveSpecies(page);
  await game.open();
  await press(id('open-main'));
  await mainShows(page, 'Proto minor');
  await press(id('open-collection'));
  await expect(page.locator('[data-species]')).toHaveCount(3);
  await drawn(page, 3);
  await fits(page, 'collection');
  await shot('collection-list');

  await press(card(2));
  await expect(collection).toHaveAttribute('data-view', 'one');
  await expect(page.getByTestId('species-history').getByRole('listitem')).toHaveText([
    'Electric MembraneIII',
    'Camouflage SkinII',
    'Propulsion Tail',
  ]);
  const name = page.getByTestId('species-name');
  await name.fill('Old Bubbles');
  await name.press('Enter');
  await expect(name).toHaveValue('Old Bubbles');
  await press(id('favourite'));
  await expect(page.getByTestId('species')).toHaveAttribute('data-favourite', 'true');
  await drawn(page, 1);
  await fits(page, 'collection');
  await shot('collection-species');

  // Side by side with the first, then back a step at a time to the card it came by.
  await press(id('compare'));
  await expect(page.locator('[data-species]')).toHaveCount(2);
  await press(card(1));
  await expect(page.locator('[data-row="propulsion_tail"] td')).toHaveText(['I', 'II']);
  await expect(page.locator('[data-row="reinforced_membrane"] td')).toHaveText(['–', 'I']);
  await drawn(page, 2);
  await fits(page, 'collection');
  await shot('collection-compare');
  const back = () => (hasTouch ? press(id('back')) : page.keyboard.press('Escape'));
  await back();
  await expect(collection).toHaveAttribute('data-view', 'one');
  await back();
  await expect(page.locator(card(2))).toBeFocused();
  await back();
  await expect.poll(() => game.screen()).toBe('main');

  // Kept over a reload: large on the main screen, first in the collection.
  await game.open();
  await press(id('open-main'));
  await mainShows(page, 'Old Bubbles');
  await expect(page.getByTestId('main')).toHaveAttribute('data-shown', 'species_2');
  await shot('main-favourite');
  await press(id('open-collection'));
  await expect(page.locator('[data-species]').first()).toContainText('Old Bubbles');
});

test('the biomes show the open pools and four silhouettes', async ({ page, game, shot }) => {
  await game.open();
  await page.getByTestId('open-main').click();
  await page.getByTestId('open-biomes').click();
  await expect(page.locator('[data-biome][data-open="true"]')).toHaveCount(1);
  await expect(page.locator('[data-biome][data-open="false"]')).toHaveCount(4);
  await fits(page, 'biomes');
  await shot('biomes');
  await page.keyboard.press('Escape');
  await expect.poll(() => game.screen()).toBe('main');
});

test('the main screen, the collection and the biomes fit the pseudo-locale', async ({ page, game, shot }) => {
  await game.open();
  await expect(page.locator('[data-saves]')).toHaveAttribute('data-saves', 'device');
  await giveSpecies(page);
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-main').click();
  await mainShows(page, 'Proto minor');
  await shot('main-qps');
  await page.getByTestId('open-biomes').click();
  await fits(page, 'biomes');
  await shot('biomes-qps');
  await page.getByTestId('back').click();
  await page.getByTestId('open-collection').click();
  await page.locator('[data-species="species_2"]').click();
  await fits(page, 'collection');
  await shot('collection-qps');
  await page.getByTestId('compare').click();
  await page.locator('[data-species="species_1"]').click();
  await fits(page, 'collection');
});
