// Accessibility (docs/systems/menus.md#accessibility): every screen passes the automatic check, also with the largest text
// on the smallest phone in long words, and the menus are gone through by the keyboard alone.
import type { Page } from '@playwright/test';
import { accessible, enter, tabTo } from '../fixtures/a11y';
import type { GameDriver } from '../fixtures/driver';
import { giveProfile, RICH } from '../fixtures/profile';
import { callEvent, calm, openOffer, showResult } from '../fixtures/stage';
import { expect, test } from '../fixtures/test';

type Shot = (name: string) => Promise<void>;
type Look = (where: string) => Promise<void>;

const focused = (page: Page) =>
  page.evaluate(() => document.activeElement?.getAttribute('data-testid') ?? null);
const goBack = (page: Page) => page.keyboard.press('Escape');

/** Through every menu by Tab, Enter, the arrows and Escape, looking at each. */
async function menus(page: Page, game: GameDriver, look: Look): Promise<void> {
  await expect(page.getByTestId('play')).toBeVisible();
  await look('title');
  // All of it in the window, down to the last line.
  for (const part of ['.eb-title-brand', '.eb-status'])
    await expect.soft(page.locator(part)).toBeInViewport({ ratio: 0.99 });

  await enter(page, 'open-settings');
  await expect(page.getByTestId('settings')).toBeVisible();
  await look('settings');
  await page
    .getByTestId('import-file')
    .setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect.poll(() => focused(page)).toBe('import-cancel');
  await look('settings-import');
  // Escape takes the question back first, then the screen.
  await goBack(page);
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  expect(await focused(page)).toBe('import');
  await goBack(page);
  await expect.poll(() => game.screen()).toBe('title');
  await expect.poll(() => focused(page)).toBe('open-settings');

  await enter(page, 'open-main');
  await expect(page.getByTestId('result-stage')).toHaveAttribute('data-ready', 'true', { timeout: 30_000 });
  await look('main');

  await enter(page, 'open-archive');
  for (const tab of ['organisms', 'mutations', 'synergies', 'events']) {
    await tabTo(page, '[role="tab"]');
    if (tab !== 'organisms') await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('archive')).toHaveAttribute('data-tab', tab);
    await look(`archive-${tab}`);
  }
  await page.keyboard.press('Home');
  for (const found of ['true', 'false']) {
    const card = page.locator(`[data-entry][data-found="${found}"]`).first();
    const id = await card.getAttribute('data-entry');
    await enter(page, `[data-entry="${id}"]`);
    await expect(page.getByTestId('archive-entry')).toBeVisible();
    await look(found === 'true' ? 'archive-found' : 'archive-unknown');
    await goBack(page);
    // The keys go on from the card they came by.
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('data-entry'))).toBe(id);
  }
  await goBack(page);
  await expect.poll(() => focused(page)).toBe('open-archive');

  await enter(page, 'open-research');
  await expect(page.getByTestId('research')).toBeVisible();
  await look('research');
  await enter(page, 'research-starting_adaptation');
  await expect.poll(() => focused(page)).toBe('research-confirm');
  await look('research-ask');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('adaptation')).toBeVisible();
  // One stop of Tab; the arrows choose.
  await tabTo(page, '[role="radio"]');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio').nth(1)).toBeChecked();
  await expect(page.getByRole('radio').nth(1)).toBeFocused();
  await look('research-adaptation');
  await goBack(page);
  await expect.poll(() => focused(page)).toBe('open-research');

  await enter(page, 'open-collection');
  await expect(page.getByTestId('collection')).toHaveAttribute('data-view', 'list');
  await look('collection');
  await enter(page, '[data-species="species_1"]');
  await expect(page.getByTestId('species')).toBeVisible();
  await look('collection-one');
  await enter(page, 'compare');
  await expect(page.getByTestId('collection')).toHaveAttribute('data-view', 'pick');
  await enter(page, '[data-species="species_2"]');
  await expect(page.getByTestId('comparison')).toBeVisible();
  await look('collection-two');
  while ((await game.screen()) === 'collection') await goBack(page);
  await expect.poll(() => focused(page)).toBe('open-collection');

  await enter(page, 'open-biomes');
  await expect(page.getByTestId('biomes')).toBeVisible();
  await look('biomes');
}

/** A run by keys: its HUD, an event, the choice, the pause menu and its settings, the result. */
async function run(page: Page, game: GameDriver, look: Look): Promise<void> {
  await enter(page, 'play');
  await expect
    .poll(async () => (await game.state().catch(() => null))?.step ?? 0, { timeout: 60_000 })
    .toBeGreaterThan(5);
  await game.hold();
  await calm(page);
  await callEvent(page, 'surge');
  await game.runOn(30);
  await expect(page.getByTestId('hud-event')).toHaveAttribute('data-phase', 'warned');
  await look('run');

  await openOffer(page);
  await game.unpace();
  await expect(page.getByTestId('choice')).toBeVisible({ timeout: 30_000 });
  const cards = page.locator('.eb-card');
  await tabTo(page, '.eb-card');
  await page.keyboard.press('Enter');
  await expect(cards.nth(0)).toHaveAttribute('aria-pressed', 'true');
  // On to the next card: Enter selects it, and does not evolve the first.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(cards.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await look('choice');

  await goBack(page);
  await expect.poll(() => focused(page)).toBe('resume');
  await look('pause');
  await enter(page, 'pause-settings');
  await expect(page.getByTestId('settings')).toBeVisible();
  await look('pause-settings');
  await goBack(page);
  await expect.poll(() => focused(page)).toBe('pause-settings');
  await enter(page, 'leave');
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 30_000 });
  await expect.poll(() => focused(page)).toBe('play-again');
  await look('result-quit');
  await showResult(page);
  await expect(page.getByTestId('species-name')).toBeVisible();
  await look('result');
  await enter(page, 'to-main');
  await expect.poll(() => game.screen()).toBe('main');
}

const lookWith =
  (page: Page, shot: Shot, prefix: string): Look =>
  async (where) => {
    await accessible(page, where);
    await shot(`${prefix}-${where}`);
  };

test('every menu passes the check, gone through by the keyboard alone', async ({ page, game, shot }) => {
  await game.open();
  await giveProfile(page, RICH);
  await game.open();
  await menus(page, game, lookWith(page, shot, 'a11y'));
});

test('a run, its choice, its pause and its result pass the check, by the keyboard alone', async ({
  page,
  game,
  shot,
}) => {
  await game.open();
  await giveProfile(page, RICH);
  await game.open({ query: 'seed=1' });
  await run(page, game, lookWith(page, shot, 'a11y'));
});

test('a new profile: the empty screens and a lesson pass the check', async ({ page, game, shot }) => {
  const look = lookWith(page, shot, 'a11y-new');
  await game.open();
  await enter(page, 'open-main');
  await enter(page, 'open-collection');
  await expect(page.getByTestId('no-species')).toBeVisible();
  await look('collection');
  await goBack(page);
  await enter(page, 'play');
  await expect(page.getByTestId('hud-lesson')).toBeVisible({ timeout: 60_000 });
  await look('lesson');
  await enter(page, 'skip-lesson');
  await expect(page.locator('[data-lesson="swim"]')).toHaveCount(0);
});

test("a new version's notice passes the check, also with the largest text", async ({
  page,
  game,
  shot,
}, info) => {
  if (info.project.name === 'phone') await page.setViewportSize({ width: 360, height: 640 });
  await game.open();
  await giveProfile(page, { ...RICH, settings: { textSize: 'largest' } });
  await game.open({ query: 'lang=qps' });
  // Only a build has a service worker to find one.
  await page.evaluate(async () => {
    const path = '/src/platform/offline.ts';
    const { useUpdate } = await import(/* @vite-ignore */ path);
    useUpdate.setState({ ready: true });
  });
  await expect(page.getByTestId('update')).toBeVisible();
  await lookWith(page, shot, 'a11y')('update');
  await enter(page, 'update-later');
  await expect(page.getByTestId('update')).toHaveCount(0);
});

for (const [lang, query] of [
  ['', ''],
  ['-qps', 'lang=qps'],
] as const)
  test(`the largest text fits every screen${lang && ' in the pseudo-locale'}`, async ({
    page,
    game,
    shot,
  }, info) => {
    // On the upright phones the smallest one: 360 × 640.
    if (info.project.name === 'phone') await page.setViewportSize({ width: 360, height: 640 });
    const look = lookWith(page, shot, `a11y-largest${lang}`);
    await game.open();
    await giveProfile(page, { ...RICH, settings: { textSize: 'largest' } });
    await game.open({ query });
    await menus(page, game, look);
    await game.open({ query: `seed=1&${query}` });
    await run(page, game, look);
  });
