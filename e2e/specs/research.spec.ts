// The research (docs/game/09-progression.md#the-research-of-the-mvp): nodes bought with Insight after a question, by
// touch or by keys, change what the next run offers and starts with, and stay bought over a reload.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

/** Gives the saved profile this much Insight, as runs would have: a later copy of the same save. */
async function giveInsight(page: Page, insight: number): Promise<void> {
  await page.evaluate((insight) => {
    const copy = JSON.parse(localStorage.getItem('eb.profile') ?? 'null');
    copy.rev += 1;
    copy.profile.insight = insight;
    localStorage.setItem('eb.profile', JSON.stringify(copy));
  }, insight);
}

/** Nothing is wider than its place, and every button is wide and tall enough for a thumb. */
async function fits(page: Page): Promise<void> {
  const cut = await page.getByTestId('research').evaluate((root) => {
    const wide = [...root.querySelectorAll<HTMLElement>('*')].filter(
      (e) => e.clientWidth > 0 && e.scrollWidth > e.clientWidth + 1,
    );
    const out = [...root.querySelectorAll('button')].filter((b) => {
      const r = b.getBoundingClientRect();
      return r.left < 0 || r.right > innerWidth || r.height < 44;
    });
    return [...wide, ...out].map((e) => `${e.tagName}.${e.className}`);
  });
  expect(cut).toEqual([]);
  await expect(page.getByTestId('play')).toBeInViewport({ ratio: 1 });
}

test('what is unlocked changes the next run: its offers, its reroll and what it starts with', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  const press = async (id: string) => {
    const button = page.getByTestId(id);
    if (hasTouch) return button.tap();
    await button.focus();
    await page.keyboard.press('Enter');
  };
  const run = async () => {
    await press('play');
    await expect
      .poll(async () => (await game.state().catch(() => null))?.step ?? 0, { timeout: 30_000 })
      .toBeGreaterThan(5);
    return game.state();
  };
  const insight = page.getByTestId('insight');

  await game.open({ query: 'seed=1' });
  const before = await run();
  expect(before.pool).not.toContain('electric_membrane');
  expect(before).toMatchObject({ rerolls: 0, creature: { mutations: [] } });

  await game.open();
  await giveInsight(page, 95);
  await game.open({ query: 'seed=1' });
  await press('open-main');
  await press('open-research');
  await expect(insight).toHaveAttribute('data-insight', '95');
  await expect(page.locator('[data-node]')).toHaveCount(6);
  await expect(page.getByTestId('adaptation')).toHaveCount(0);
  await fits(page);
  await shot('research');

  // The question first: no, then yes.
  const electric = page.locator('[data-node="bioelectric_studies"]');
  await press('research-bioelectric_studies');
  await expect(page.getByTestId('research-confirm')).toBeFocused();
  await fits(page);
  await shot('research-ask');
  if (hasTouch) await page.getByTestId('research-cancel').tap();
  else await page.keyboard.press('Escape');
  await expect(page.getByTestId('research-confirm')).toHaveCount(0);
  await expect(insight).toHaveAttribute('data-insight', '95');
  expect(await game.screen()).toBe('research');
  for (const [node, left] of [
    ['bioelectric_studies', '75'],
    ['second_look', '45'],
    ['starting_adaptation', '5'],
  ] as const) {
    await press(`research-${node}`);
    await press('research-confirm');
    await expect(page.locator(`[data-node="${node}"]`)).toHaveAttribute('data-bought', 'true');
    await expect(insight).toHaveAttribute('data-insight', left);
  }
  await expect(electric.getByRole('button')).toHaveCount(0);
  // Too dear now: no button, and how much is missing.
  await expect(page.getByTestId('research-deep_ranks')).toHaveCount(0);
  await expect(page.getByTestId('missing-deep_ranks')).toContainText('30');

  await page.getByRole('radio', { name: 'Propulsion Tail' }).click();
  await expect(page.getByRole('radio', { checked: true })).toHaveText('Propulsion Tail');
  await fits(page);
  await shot('research-adaptation');

  const after = await run();
  expect(after.pool).toContain('electric_membrane');
  expect(after.pool).not.toContain('camouflage_skin');
  expect(after).toMatchObject({
    rerolls: 1,
    deepRanks: false,
    creature: { mutations: [{ id: 'propulsion_tail', rank: 1 }] },
  });

  // Kept over a reload; the choice before a run comes first.
  await game.open();
  await press('open-main');
  await press('open-research');
  await expect(insight).toHaveAttribute('data-insight', '5');
  await expect(page.locator('[data-node]').first()).toHaveAttribute('data-node', 'starting_adaptation');
  await expect(page.getByRole('radio', { checked: true })).toHaveText('Propulsion Tail');
  await press('back');
  await expect.poll(() => game.screen()).toBe('main');
});

test('the research fits the pseudo-locale', async ({ page, game, shot }) => {
  await game.open();
  await giveInsight(page, 100);
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-main').click();
  await page.getByTestId('open-research').click();
  await page.getByTestId('research-starting_adaptation').click();
  await fits(page);
  await page.getByTestId('research-confirm').click();
  await expect(page.getByTestId('adaptation')).toBeVisible();
  await fits(page);
  await shot('research-qps');
});
