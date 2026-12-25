// The controls' settings (M5.C5): each way a thumb plays, chosen in Settings and felt on the input bench's
// marker and in a run; the settings opened from the pause menu over a run that then goes on.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const choose = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true }).click();

/** Real touches through the browser: capture and gestures behave as on a phone. */
async function touches(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
}

const steersBy = (page: Page, frame: string) =>
  expect(page.getByTestId('marker')).toHaveAttribute('data-frame', frame);

const middleOf = async (page: Page, testId: string) => {
  const box = await page.getByTestId(testId).boundingBox();
  if (!box) throw new Error(`${testId} is not on screen`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
};

/** Sets the controls in Settings, then opens the bench, which plays as they say. */
async function benchWith(
  page: Page,
  game: { open(o?: { query?: string }): Promise<void> },
  set: () => Promise<void>,
) {
  await game.open();
  await page.getByTestId('open-settings').click();
  await set();
  await game.open({ query: 'input' });
  await expect(page.getByTestId('marker')).toHaveAttribute('data-frame', /,/);
}

test('a thumb swims with each control the settings offer', async ({ page, game, shot, hasTouch }) => {
  test.skip(!hasTouch, 'a touch screen');
  const { width, height } = page.viewportSize() as { width: number; height: number };

  // The floating stick, the default: where the thumb lands.
  await benchWith(page, game, () => choose(page, 'Touch', 'Stick where the thumb lands'));
  let touch = await touches(page);
  const from = { x: Math.round(width / 2), y: Math.round(height * 0.75) };
  await touch('touchStart', from);
  await expect(page.getByTestId('stick')).toBeVisible();
  expect(await middleOf(page, 'stick')).toEqual(from);
  await touch('touchMove', { x: from.x + 60, y: from.y });
  await steersBy(page, '127,0');
  await touch('touchEnd');
  await steersBy(page, '0,0');

  // Follow the finger: no stick, the marker swims to where it is held.
  await benchWith(page, game, () => choose(page, 'Touch', 'Follow the finger'));
  touch = await touches(page);
  const marker = await middleOf(page, 'marker');
  await touch('touchStart', { x: marker.x + 120, y: marker.y });
  await steersBy(page, '127,0');
  await expect(page.getByTestId('stick')).toBeHidden();
  await touch('touchEnd');
  await steersBy(page, '0,0');

  // The fixed stick, large and on the left: on show before a thumb lands, steered from its middle.
  await benchWith(page, game, async () => {
    await choose(page, 'Touch', 'Fixed stick');
    await choose(page, 'Stick size', 'Large');
    await page.getByRole('switch', { name: 'Fixed stick on the left' }).click();
  });
  touch = await touches(page);
  await touch('touchStart', { x: Math.round(width / 2), y: Math.round(height / 3) });
  await touch('touchEnd');
  const stick = page.getByTestId('stick');
  await expect(stick).toBeVisible();
  const middle = await middleOf(page, 'stick');
  expect(middle.x).toBeLessThan(width / 3);
  expect(middle.y).toBeGreaterThan(height * 0.66);
  // Larger than the floating stick's 96 px, and full speed only beyond its 48 px.
  expect((await stick.boundingBox())?.width).toBeGreaterThan(120);
  await touch('touchStart', { x: Math.round(width / 2), y: Math.round(height / 2) });
  await touch('touchMove', { x: middle.x + 50, y: middle.y });
  await expect(page.getByTestId('marker')).toHaveAttribute('data-frame', /^(1[01]\d|\d\d),0$/);
  await touch('touchMove', { x: middle.x + 80, y: middle.y });
  await steersBy(page, '127,0');
  await shot('controls-fixed-stick');
  await touch('touchEnd');
  await steersBy(page, '0,0');
  await expect(stick).toBeVisible();
});

test('the fixed stick stands in its corner in a run', async ({ page, game, shot, hasTouch }) => {
  test.skip(!hasTouch, 'a touch screen');
  await game.open();
  await page.getByTestId('open-settings').click();
  await choose(page, 'Touch', 'Fixed stick');
  const { step, map } = await game.play('first_pool', 7);
  const touch = await touches(page);
  const { width, height } = page.viewportSize() as { width: number; height: number };
  await touch('touchStart', { x: Math.round(width / 2), y: Math.round(height / 2) });
  const stick = page.getByTestId('stick');
  await expect(stick).toBeVisible();
  const middle = await middleOf(page, 'stick');
  expect(middle.x).toBeGreaterThan(width * 0.66);
  expect(middle.y).toBeGreaterThan(height * 0.66);
  // Towards the goal: the way out of the start is open.
  const way = { x: map.goal.x - map.start.x, y: map.goal.y - map.start.y };
  const length = Math.hypot(way.x, way.y) || 1;
  await touch('touchMove', { x: middle.x + (80 * way.x) / length, y: middle.y + (80 * way.y) / length });
  await expect
    .poll(async () => {
      const { vx, vy } = (await game.state()).creature;
      return Math.hypot(vx, vy);
    })
    .toBeGreaterThan(0.5);
  expect((await game.state()).step).toBeGreaterThan(step);
  await shot('controls-run-fixed');
  await touch('touchEnd');
});

test('the settings open over a paused run, which then goes on', async ({ page, game, shot }) => {
  await game.play('first_pool', 7);
  await page.getByTestId('pause').click();
  await page.getByTestId('pause-settings').click();
  const settings = page.getByTestId('settings');
  await expect(settings).toBeVisible();
  // No profile's file in a run.
  await expect(page.getByTestId('export')).toHaveCount(0);
  const { step } = await game.state();
  await page.getByRole('switch', { name: 'Vibration' }).click();
  await choose(page, 'Touch', 'Follow the finger');
  await shot('controls-pause-settings');
  await page.waitForTimeout(300);
  expect((await game.state()).step).toBe(step);

  // Escape goes back to the menu, not out of the pause.
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(page.getByTestId('resume')).toBeVisible();
  await page.getByTestId('pause-settings').click();
  await page.getByTestId('back').click();
  await page.getByTestId('resume').click();
  await expect.poll(async () => (await game.state()).step).toBeGreaterThan(step + 10);
  const state = await game.state();
  expect(state.paused).toBe(false);
  expect(state.ended).toBeNull();
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('eb.profile') ?? '{}').profile?.settings))
    .toMatchObject({ vibration: false, touch: 'follow' });
});
