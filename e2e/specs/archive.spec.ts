// The Genetic Archive (docs/game/13-ui-ux.md#the-archive), by touch or by keys: a fresh archive is silhouettes with
// their clues, Field Notes makes a clue precise, a full one shows every entry with its portrait and relations; it
// opens from the main screen and from the results.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const ALL = [
  ...['nutrient_cell', 'tiny_swimmer', 'small_hunter', 'floating_grazer', 'spore_drifter', 'basic_predator'],
  ...['prism_swimmer', 'rare_matter', 'absorption_pores', 'propulsion_tail', 'reinforced_membrane'],
  ...[
    'regenerative_cells',
    'camouflage_skin',
    'electric_membrane',
    'arc_wake',
    'living_fortress',
    'silent_grazer',
  ],
  ...['overcharge', 'nutrient_bloom', 'energy_surge', 'predator_migration'],
];

/** Changes the saved profile as runs and research would have: a later copy of the same save. */
async function giveProfile(
  page: Page,
  change: { discovered?: string[]; research?: string[] },
): Promise<void> {
  await page.evaluate((change) => {
    const copy = JSON.parse(localStorage.getItem('eb.profile') ?? 'null');
    copy.rev += 1;
    if (change.discovered) copy.profile.archive.discovered = change.discovered;
    if (change.research) copy.profile.research = change.research;
    localStorage.setItem('eb.profile', JSON.stringify(copy));
  }, change);
}

/** Nothing is wider than its place, and every button is wide and tall enough for a thumb. */
async function fits(page: Page): Promise<void> {
  const cut = await page.getByTestId('archive').evaluate((root) => {
    const wide = [...root.querySelectorAll<HTMLElement>('*')].filter(
      // Not the words for a screen reader alone (1 px), nor a clue that ends after three lines.
      (e) =>
        e.clientWidth > 1 &&
        e.scrollWidth > e.clientWidth + 1 &&
        getComputedStyle(e).webkitLineClamp === 'none',
    );
    const out = [...root.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left < 0 || r.right > innerWidth || r.height < 44;
    });
    return [...wide, ...out].map((e) => `${e.tagName}.${e.className}`);
  });
  expect(cut).toEqual([]);
}

const drawn = (page: Page, count: number) =>
  expect(page.locator('[data-drawn="true"]')).toHaveCount(count, { timeout: 30_000 });

test('a fresh archive gives clues, Field Notes makes them precise, a full one shows all', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  const press = async (selector: string) => {
    const button = page.locator(selector).first();
    if (hasTouch) return button.tap();
    await button.focus();
    await page.keyboard.press('Enter');
  };
  const archive = page.getByTestId('archive');
  const entry = (id: string) => `[data-entry="${id}"]`;

  // Fresh: every organism a silhouette with its clue, no names.
  await game.open();
  await press('[data-testid="open-main"]');
  await press('[data-testid="open-archive"]');
  await expect(archive).toHaveAttribute('data-tab', 'organisms');
  await expect(page.locator('[data-entry][data-found="false"]')).toHaveCount(8);
  await expect(page.locator('[data-silhouette]')).toHaveCount(7);
  await fits(page);
  await shot('archive-fresh');
  await press(entry('prism_swimmer'));
  await expect(archive).toHaveAttribute('data-view', 'one');
  await expect(page.getByTestId('archive-clue')).toContainText('crystal formations');
  await expect(page.getByTestId('field-notes')).toHaveCount(0);
  await fits(page);
  await shot('archive-clue');

  // Field Notes: the clue names the module and the event.
  await giveProfile(page, { research: ['field_notes'] });
  await game.open();
  await page.getByTestId('open-main').click();
  await page.getByTestId('open-archive').click();
  await page.locator(entry('prism_swimmer')).click();
  await expect(page.getByTestId('field-notes')).toContainText('Energy Surge');
  await expect(page.getByTestId('field-notes')).toContainText('the crystal formations');
  await shot('archive-notes');

  // Full: names and portraits in every tab, an entry with its relations.
  await giveProfile(page, { discovered: ALL });
  await game.open();
  await page.getByTestId('open-main').click();
  await press('[data-testid="open-archive"]');
  await expect(page.locator('[data-entry][data-found="true"]')).toHaveCount(8);
  await drawn(page, 8);
  await fits(page);
  await shot('archive-full');
  for (const [tab, count] of [
    ['mutations', 6],
    ['synergies', 4],
    ['events', 3],
  ] as const) {
    await press(`[data-testid="archive-tab-${tab}"]`);
    await expect(archive).toHaveAttribute('data-tab', tab);
    await expect(page.locator('[data-entry][data-found="true"]')).toHaveCount(count);
    await drawn(page, count);
    await fits(page);
    await shot(`archive-${tab}`);
  }
  await press('[data-testid="archive-tab-organisms"]');
  await press(entry('small_hunter'));
  await expect(page.getByTestId('archive-relations')).toContainText('Basic Predator');
  await drawn(page, 1);
  await fits(page);
  await shot('archive-entry');

  // Back a step at a time to the card it came by, then to the main screen.
  const back = () => (hasTouch ? press('[data-testid="back"]') : page.keyboard.press('Escape'));
  await back();
  await expect(archive).toHaveAttribute('data-view', 'list');
  if (!hasTouch) await expect(page.locator(entry('small_hunter'))).toBeFocused();
  await back();
  await expect.poll(() => game.screen()).toBe('main');
});

test('the tabs follow the arrow keys', async ({ page, game }) => {
  await game.open();
  await page.getByTestId('open-main').click();
  await page.getByTestId('open-archive').click();
  await page.getByTestId('archive-tab-organisms').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('archive')).toHaveAttribute('data-tab', 'mutations');
  await expect(page.getByTestId('archive-tab-mutations')).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByTestId('archive')).toHaveAttribute('data-tab', 'events');
});

test('the archive fits the pseudo-locale', async ({ page, game, shot }) => {
  await game.open();
  await giveProfile(page, { discovered: ALL.slice(0, 4), research: ['field_notes'] });
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-main').click();
  await page.getByTestId('open-archive').click();
  await fits(page);
  await shot('archive-qps');
  await page.locator('[data-entry="prism_swimmer"]').click();
  await fits(page);
  await shot('archive-qps-entry');
});
