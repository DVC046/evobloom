// The returning player (docs/game/09-progression.md, docs/systems/host.md#the-browsers-stores): a won run's
// discoveries and Insight, a node researched with it, all found again after a reload, the unlock in the next
// run's offers; and a second tab of the same browser that changes the profile adds to it, never over it.
import type { Page } from '@playwright/test';
import { GameDriver, type RunState } from '../fixtures/driver';
import { expect, test } from '../fixtures/test';

/** With this seed a greedy feeder evolves three times and wakes the Node soonest (run.spec.ts). */
const WIN = 15;
const UNLOCK = { node: 'bioelectric_studies', mutation: 'electric_membrane', cost: 20 };
const ended = (state: RunState) => state.ended !== null;
const has = (state: RunState, id: string) => state.creature.mutations.some((m) => m.id === id);

/** A tap on a touch screen, else the focus and Enter. */
const pressOn = (page: Page, hasTouch: boolean) => async (id: string) => {
  const button = page.getByTestId(id);
  if (hasTouch) return button.tap();
  await button.focus();
  await page.keyboard.press('Enter');
};

/** The entries found in every tab of the Archive, read from the tabs' counts. */
async function found(page: Page): Promise<number> {
  const counts = await page.locator('.eb-archive-tab-count').allTextContents();
  expect(counts.length).toBeGreaterThan(0);
  return counts.reduce((sum, text) => sum + Number(/\d+/.exec(text)?.[0] ?? Number.NaN), 0);
}

test('a returning player finds the run, its Insight and its research again, from either tab', async ({
  page,
  game,
  gl,
  hasTouch,
  errors,
  shot,
}) => {
  // Two runs: four minutes alone, nine beside another `e2e --all`.
  test.setTimeout(900_000);
  const press = pressOn(page, hasTouch);
  const insight = page.getByTestId('insight');

  // A second tab, open before the run: what it holds of the profile is from before.
  const other = await page.context().newPage();
  other.on('pageerror', (e) => errors.push(`other tab: ${e.message}`));
  await new GameDriver(other, gl, hasTouch).open();
  await pressOn(other, hasTouch)('open-settings');
  const english = other.getByRole('radio', { name: 'English' });
  await expect(english).not.toBeChecked();

  // A won run on a new profile.
  await page.bringToFront();
  const { map } = await game.play('first_pool', WIN);
  await game.feedUntil((s) => s.objective?.kind === 'reach_goal' && s.offer === null);
  await game.swimTo(map.goal, { until: ended });
  expect((await game.waitFor('run_ended')).ended).toBe('goal');
  await expect.poll(() => game.screen(), { timeout: 10_000 }).toBe('result');
  // The screen is named before its chunk has come: the results' own mark first.
  await expect(page.getByTestId('result')).toHaveAttribute('data-outcome', 'goal');
  const discoveries = await page.getByTestId('result-discoveries').getByRole('listitem').count();
  expect(discoveries).toBeGreaterThan(0);
  const gained = Number(await page.getByTestId('result-insight').getAttribute('data-gained'));
  expect(gained).toBeGreaterThanOrEqual(UNLOCK.cost);
  await page.getByTestId('result-insight').scrollIntoViewIfNeeded();
  await expect(page.getByTestId('result-insight')).toHaveText(`+${gained}`);
  await shot('return-won');

  // Its Insight buys a node.
  await press('to-research');
  await expect(insight).toHaveAttribute('data-insight', String(gained));
  await press(`research-${UNLOCK.node}`);
  await press('research-confirm');
  await expect(page.locator(`[data-node="${UNLOCK.node}"]`)).toHaveAttribute('data-bought', 'true');
  const left = String(gained - UNLOCK.cost);
  await expect(insight).toHaveAttribute('data-insight', left);

  // The other tab, still on what it read before the run, changes a setting: the run and the node stay.
  await other.bringToFront();
  if (hasTouch) await english.tap();
  else await english.click();
  await expect(english).toBeChecked();
  await other.reload();
  await pressOn(other, hasTouch)('open-main');
  await pressOn(other, hasTouch)('open-research');
  await expect(other.getByTestId('insight')).toHaveAttribute('data-insight', left);
  await expect(other.locator(`[data-node="${UNLOCK.node}"]`)).toHaveAttribute('data-bought', 'true');
  await other.close();

  // Reloaded, this tab finds the other's setting, the Insight left, the node, and every discovery in the Archive.
  await page.bringToFront();
  await game.open();
  await press('open-settings');
  await expect(page.getByRole('radio', { name: 'English' })).toBeChecked();
  await press('back');
  await press('open-main');
  await press('open-research');
  await expect(insight).toHaveAttribute('data-insight', left);
  await expect(page.locator(`[data-node="${UNLOCK.node}"]`)).toHaveAttribute('data-bought', 'true');
  await press('back');
  await press('open-archive');
  await expect(page.getByTestId('archive')).toBeVisible();
  expect(await found(page)).toBe(discoveries);
  await expect(page.locator('[data-drawn="true"]').first()).toBeVisible({ timeout: 30_000 });
  await shot('return-archive');

  // The next run draws the unlocked mutation, and an offer shows it.
  game.prefer([UNLOCK.mutation]);
  const next = await game.play('first_pool', WIN);
  expect(next.pool).toContain(UNLOCK.mutation);
  const evolved = await game.feedUntil((s) => has(s, UNLOCK.mutation) || (s.events.mutated ?? 0) >= 4);
  expect(has(evolved, UNLOCK.mutation), 'an offer showed the unlocked mutation').toBe(true);
  await shot('return-unlocked');
});
