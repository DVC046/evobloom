// Opt-in playtest metrics (docs/systems/metrics.md): nothing is kept or sent before the Settings switch; with it on, a
// run's start and end go to the collector in a batch. `?metrics=<url>` gives the development build its address.
import type { Page } from '@playwright/test';
import { accessible } from '../fixtures/a11y';
import { expect, test } from '../fixtures/test';

const COLLECTOR = 'http://collector.test/m';

interface Handle {
  __game: { metrics(): { active: boolean; waiting: { type: string }[] } };
}
const waiting = (page: Page) =>
  page.evaluate(() => (window as unknown as Handle).__game.metrics().waiting.map((e) => e.type));

async function quit(page: Page) {
  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect(page.getByTestId('result')).toBeVisible();
}

test('nothing leaves before the switch; with it on, a run goes to the collector', async ({
  page,
  game,
  shot,
}) => {
  const sent: { install: string; events: { type: string; outcome?: string }[] }[] = [];
  await page.route('http://collector.test/**', async (route) => {
    sent.push(JSON.parse(route.request().postData() ?? '{}'));
    await route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
  });

  await game.play('first_pool', 1, `metrics=${COLLECTOR}`);
  await quit(page);
  expect(await waiting(page)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('eb.metrics'))).toBeNull();

  await game.open({ query: `metrics=${COLLECTOR}` });
  await page.getByTestId('open-settings').click();
  const toggle = page.getByRole('switch', { name: 'Send play data to the makers' });
  await expect(toggle).not.toBeChecked();
  await expect(page.getByTestId('metrics-list').getByRole('listitem')).toHaveCount(3);
  await toggle.scrollIntoViewIfNeeded();
  await shot('settings-metrics');
  await accessible(page, 'settings with the playtest group');
  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect.poll(() => waiting(page)).toEqual(['opened']);
  expect(sent).toEqual([]);

  await game.play('first_pool', 1, `metrics=${COLLECTOR}`);
  await quit(page);
  await expect
    .poll(() => sent.flatMap((b) => b.events.map((e) => e.type)))
    .toEqual(expect.arrayContaining(['run_started', 'run_ended']));
  const ended = sent.flatMap((b) => b.events).find((e) => e.type === 'run_ended');
  expect(ended?.outcome).toBe('quit');
  expect(new Set(sent.map((b) => b.install)).size).toBe(1);
  expect(sent[0]?.install).toMatch(/^[0-9a-f]{16}$/);
});
