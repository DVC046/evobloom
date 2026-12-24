// The input bench: a marker swims by touch, by mouse and by keys, through the browser's real events.
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

interface Marker {
  x: number;
  y: number;
  frame: string;
  device: string;
}

async function marker(page: Page): Promise<Marker> {
  const el = page.getByTestId('marker');
  await expect(el).toHaveAttribute('data-frame', /,/);
  return el.evaluate((e) => {
    const { x, y, frame, device } = (e as HTMLElement).dataset;
    return { x: Number(x), y: Number(y), frame: frame ?? '', device: device ?? '' };
  });
}

/** Waits until the marker's last frame is `frame`. */
const steersBy = (page: Page, frame: string) =>
  expect(page.getByTestId('marker')).toHaveAttribute('data-frame', frame);

/** Real touches through the browser, not synthetic events: capture and gestures behave as on a phone. */
async function touches(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number }[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, id) => ({ ...p, id })) });
}

test('a thumb swims the marker with the floating stick', async ({ page, game, shot, hasTouch }) => {
  test.skip(!hasTouch, 'a touch screen');
  await game.open({ query: 'input' });
  await marker(page);
  const touch = await touches(page);
  const { width, height } = page.viewportSize() as { width: number; height: number };
  const from = { x: Math.round(width / 2), y: Math.round(height * 0.75) };
  const stick = page.getByTestId('stick');
  await expect(stick).toBeHidden();

  await touch('touchStart', from);
  await expect(stick).toBeVisible();
  const box = await stick.boundingBox();
  expect(Math.round((box?.x ?? 0) + (box?.width ?? 0) / 2)).toBe(from.x);
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0) / 2)).toBe(from.y);
  // Downwards first: the browser would pull to refresh.
  await touch('touchMove', { x: from.x, y: from.y + 60 });
  await steersBy(page, '0,127');
  await touch('touchMove', { x: from.x + 60, y: from.y });
  await steersBy(page, '127,0');
  await expect.poll(async () => (await marker(page)).x).toBeGreaterThan(0.5);
  await shot('input-stick');

  await touch('touchEnd');
  await steersBy(page, '0,0');
  await expect(stick).toBeHidden();
  const rest = await marker(page);
  expect(rest.y).toBeGreaterThan(0);
  expect(rest.device).toBe('touch');
});

test('the marker follows a held finger when asked to', async ({ page, game, hasTouch }) => {
  test.skip(!hasTouch, 'a touch screen');
  await game.open({ query: 'input=follow' });
  await marker(page);
  const touch = await touches(page);
  const { width, height } = page.viewportSize() as { width: number; height: number };
  await touch('touchStart', { x: width / 2 - 80, y: height / 2 });
  // It steers left, in full only while far from the finger: a page slow to be read may first see it slowing
  // as it arrives, or already there.
  await expect
    .poll(async () => {
      const { x, frame } = await marker(page);
      const [left, down] = frame.split(',').map(Number);
      return x < -0.5 || ((left ?? 0) < 0 && down === 0);
    })
    .toBe(true);
  await expect(page.getByTestId('stick')).toBeHidden();
  // Two units to the left, and there it rests under the finger.
  await expect.poll(async () => (await marker(page)).x).toBeLessThan(-1.7);
  await touch('touchEnd');
  expect((await marker(page)).x).toBeGreaterThan(-2);
});

test('the held mouse steers towards the cursor', async ({ page, game }) => {
  await game.open({ query: 'input' });
  const { width, height } = page.viewportSize() as { width: number; height: number };
  await page.mouse.move(width / 2, height / 2 - 120);
  expect((await marker(page)).frame).toBe('0,0');
  await page.mouse.down();
  // Straight up, as far as the frame reaches (0,-127) at first; under load the first look may find it half
  // way, or (some 3 s after the press) at rest there. A failure shows the marker: at 0 the press was lost.
  await expect
    .poll(async () => {
      const at = await marker(page);
      const [x, y] = at.frame.split(',').map(Number);
      return x === 0 && ((y as number) < 0 || at.y < -0.5) ? 'up' : at;
    })
    .toBe('up');
  await expect.poll(async () => (await marker(page)).y).toBeLessThan(-0.5);
  await page.mouse.up();
  await steersBy(page, '0,0');
  expect((await marker(page)).device).toBe('mouse');
});

test('the keys swim it, and a lost focus lets them go', async ({ page, game }) => {
  await game.open({ query: 'input' });
  await marker(page);
  await page.keyboard.down('KeyD');
  await page.keyboard.down('ArrowDown');
  await steersBy(page, '90,90');
  await expect.poll(async () => (await marker(page)).x).toBeGreaterThan(0.5);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await steersBy(page, '0,0');
  expect((await marker(page)).device).toBe('keys');
});

test('a tap on a button over the water does not steer', async ({ page, game }) => {
  await game.open({ query: 'input' });
  await marker(page);
  const back = await page.getByTestId('back').boundingBox();
  await page.mouse.move((back?.x ?? 0) + 10, (back?.y ?? 0) + 10);
  await page.mouse.down();
  await expect(page.getByTestId('marker')).toHaveAttribute('data-device', 'mouse');
  expect((await marker(page)).frame).toBe('0,0');
  await page.mouse.up();
  await expect.poll(() => game.screen()).toBe('title');
});
