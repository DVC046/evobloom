// Title → run → result → run again (docs/game/13-ui-ux.md#screens): by touch on a touch screen, by keys
// elsewhere; restart opens the next pool, and Escape leaves the result for the main screen.
import { expect, test } from '../fixtures/test';

test('the title opens a run, quitting shows its result, and play again opens the next', async ({
  page,
  game,
  shot,
  hasTouch,
}) => {
  await game.open({ query: 'seed=1' });
  const press = async (id: string) => {
    const button = page.getByTestId(id);
    if (hasTouch) await button.tap();
    else {
      await expect(button).toBeFocused();
      await page.keyboard.press('Enter');
    }
  };

  if (hasTouch) await page.getByTestId('play').tap();
  else {
    await page.getByTestId('play').focus();
    await page.keyboard.press('Enter');
  }
  await expect.poll(() => game.screen()).toBe('run');
  await expect
    .poll(async () => (await game.state().catch(() => null))?.step ?? 0, { timeout: 30_000 })
    .toBeGreaterThan(30);
  expect((await game.state()).seed).toBe(1);

  // Pause, then quit: by a tap, or by Escape and the keys down the menu.
  if (hasTouch) await page.getByTestId('pause').tap();
  else await page.keyboard.press('Escape');
  await expect(page.getByTestId('resume')).toBeFocused();
  // Past the settings and restart.
  if (!hasTouch) for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await press('leave');

  await expect.poll(() => game.screen()).toBe('result');
  const result = page.getByTestId('result');
  await expect(result).toHaveAttribute('data-outcome', 'quit');
  await expect(page.getByTestId('result-time')).toHaveText(/^0:\d\d$/);
  await expect(page.getByTestId('result-size')).toContainText('1');
  await expect(page.getByTestId('play-again')).toBeFocused();
  expect(
    await page.evaluate(() => (window as unknown as { __game: { world(): unknown } }).__game.world()),
  ).toBeNull();
  await shot('flow-result');

  await press('play-again');
  await expect.poll(() => game.screen()).toBe('run');
  await expect.poll(async () => (await game.state().catch(() => null))?.seed, { timeout: 30_000 }).toBe(2);
  await expect.poll(async () => (await game.state()).step, { timeout: 30_000 }).toBeGreaterThan(5);
});

test('restart gives the run up for the next pool, and it counts too; Escape on the result goes to the main screen', async ({
  page,
  game,
}) => {
  const before = await game.play('first_pool', 4);
  expect(before.seed).toBe(4);
  await page.getByTestId('pause').click();
  await page.getByTestId('restart').click();
  await expect.poll(async () => (await game.state().catch(() => null))?.seed, { timeout: 30_000 }).toBe(5);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect.poll(async () => (await game.state()).step, { timeout: 30_000 }).toBeGreaterThan(5);
  expect((await game.state()).paused).toBe(false);

  await page.getByTestId('pause').click();
  await page.getByTestId('leave').click();
  await expect.poll(() => game.screen()).toBe('result');
  await expect(page.getByTestId('play-again')).toBeFocused();
  await expect(page.getByTestId('result-mutations')).toHaveCount(0);
  // The run given up by the restart and the one left are both in the saved profile, by their seeds.
  const counted = await page.evaluate(
    () => JSON.parse(localStorage.getItem('eb.profile') ?? '{}').profile?.counted,
  );
  expect(counted?.map((mark: string) => mark.split(':')[0])).toEqual(['4', '5']);
  await page.keyboard.press('Escape');
  await expect.poll(() => game.screen()).toBe('main');
});
