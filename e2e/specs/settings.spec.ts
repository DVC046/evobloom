// The settings: each is kept over a reload, and quality, motion and text size do what they say; the profile goes
// to a file and comes back from one. The controls: controls.spec.ts.
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures/test';

const choose = (page: Page, group: string, name: string) =>
  page.getByRole('radiogroup', { name: group }).getByRole('radio', { name, exact: true }).click();

/** The settings as the device keeps them, once they match. */
const kept = (page: Page, settings: Record<string, unknown>) =>
  expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('eb.profile') ?? '{}').profile?.settings))
    .toMatchObject(settings);

test('every setting survives a reload', async ({ page, game, shot }) => {
  await game.open();
  await page.getByTestId('open-settings').click();
  await shot('settings');
  await page.getByRole('slider', { name: 'Music' }).fill('30');
  await page.getByRole('slider', { name: 'Effects' }).press('ArrowRight');
  await page.getByRole('switch', { name: 'Mute everything' }).click();
  await choose(page, 'Graphics quality', 'High');
  await choose(page, 'Motion', 'Reduced');
  await page.getByRole('switch', { name: 'Patterns as well as colours' }).click();
  await choose(page, 'Text size', 'Large');
  await choose(page, 'Language', 'English');
  await choose(page, 'Touch', 'Fixed stick');
  await choose(page, 'Stick size', 'Small');
  await page.getByRole('switch', { name: 'Fixed stick on the left' }).click();
  await page.getByRole('switch', { name: 'Vibration' }).click();
  await kept(page, {
    ...{ music: 30, effects: 90, muted: true, quality: 'high', motion: 'reduced' },
    ...{ patterns: true, textSize: 'large', language: 'en' },
    ...{ touch: 'fixed', stickSize: 'small', leftHanded: true, vibration: false },
  });

  await game.open();
  await page.getByTestId('open-settings').click();
  await expect(page.getByRole('slider', { name: 'Music' })).toHaveValue('30');
  await expect(page.getByRole('slider', { name: 'Effects' })).toHaveValue('90');
  for (const name of ['Mute everything', 'Patterns as well as colours', 'Fixed stick on the left'])
    await expect(page.getByRole('switch', { name })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Vibration' })).not.toBeChecked();
  await expect(page.getByRole('radio', { checked: true })).toHaveText([
    'High',
    'Reduced',
    'Large',
    'English',
    'Fixed stick',
    'Small',
  ]);
});

test('low quality draws fewer pixels and no shadows, high the most', async ({ page, game }) => {
  const drawn = async (quality: string) => {
    await game.open();
    await page.getByTestId('open-settings').click();
    await choose(page, 'Graphics quality', quality);
    await page.getByTestId('back').click();
    await expect(page.locator('.eb-title canvas')).toBeVisible();
    await expect.poll(async () => (await game.renderer()).calls).toBeGreaterThan(0);
    // The probe keeps the last canvas's numbers until this one has drawn.
    const { frames } = await game.renderer();
    await expect.poll(async () => (await game.renderer()).frames).toBeGreaterThan(frames + 5);
    return game.renderer();
  };
  const high = await drawn('High');
  const low = await drawn('Low');
  expect(high.ratio).toBe(await page.evaluate(() => Math.min(2, devicePixelRatio)));
  expect(low.ratio).toBe(1);
  expect(low.calls).toBeLessThan(high.calls);
});

test('reduced motion holds the pool still and makes the interface instant', async ({ page, game }) => {
  const fast = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--eb-fast').trim());
  const drawnInHalfASecond = async () => {
    await game.renderer();
    await page.waitForTimeout(500);
    const { frames } = await game.renderer();
    await page.waitForTimeout(500);
    return (await game.renderer()).frames - frames;
  };
  await game.open();
  expect(await fast()).not.toMatch(/^0m?s$/);
  expect(await drawnInHalfASecond()).toBeGreaterThan(1);
  await page.getByTestId('open-settings').click();
  await choose(page, 'Motion', 'Reduced');
  await page.getByTestId('back').click();
  await expect(page.locator('.eb-title canvas')).toBeVisible();
  expect(await fast()).toMatch(/^0m?s$/);
  expect(await drawnInHalfASecond()).toBeLessThanOrEqual(1);
});

test('the text grows with its size, and nothing leaves the window', async ({ page, game, shot }) => {
  const size = () =>
    page.getByRole('heading', { level: 2 }).evaluate((h) => Number.parseFloat(getComputedStyle(h).fontSize));
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-settings').click();
  const normal = await size();
  // The pseudo-locale's names are stretched: the third group of choices is the text's size.
  await page.getByRole('radiogroup').nth(2).getByRole('radio').nth(2).click();
  expect((await size()) / normal).toBeCloseTo(1.3, 2);
  const wide = await page.evaluate(() =>
    [...document.querySelectorAll('.eb-screen *')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.left < 0 || r.right > innerWidth + 0.5 || e.scrollWidth > e.clientWidth + 1;
      })
      .map((e) => `${e.tagName} ${e.className}: ${e.scrollWidth} in ${e.clientWidth}`),
  );
  await shot('settings-largest-qps');
  expect(wide).toEqual([]);
  await page.locator('.eb-scroll').evaluate((s) => s.scrollTo(0, s.scrollHeight));
  await shot('settings-largest-qps-end');
  await page.getByTestId('back').click();
  await game.renderer();
  await shot('settings-title-largest-qps');
});

test('a profile goes to a file and comes back in a fresh one; a wrong file is refused', async ({
  page,
  game,
  shot,
}) => {
  await game.open({ query: 'fresh' });
  await page.getByTestId('open-settings').click();
  await choose(page, 'Text size', 'Largest');
  await choose(page, 'Language', 'English');
  await choose(page, 'Touch', 'Follow the finger');
  const downloading = page.waitForEvent('download');
  await page.getByTestId('export').click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^evobloom-profile-\d{4}-\d\d-\d\d\.json$/);
  const text = await readFile((await download.path()) as string, 'utf8');
  expect(JSON.parse(text)).toMatchObject({
    kind: 'evobloom-profile',
    profile: { settings: { textSize: 'largest', language: 'en', touch: 'follow' } },
  });
  await expect(page.getByTestId('profile-note')).toHaveText('The profile is saved to your downloads.');

  // Another fresh profile: the file's, settings and language, after a confirmation.
  await game.open({ query: 'fresh' });
  await page.getByTestId('open-settings').click();
  await expect(page.getByRole('radio', { checked: true })).toHaveText([
    'Automatic',
    'Follow this device',
    'Normal',
    'Follow this device',
    'Stick where the thumb lands',
    'Normal',
  ]);
  const load = (name: string, body: string) =>
    page
      .getByTestId('import-file')
      .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
  await load('notes.json', '{"hello": 1}');
  await page.getByTestId('import-confirm').click();
  await expect(page.getByTestId('profile-note')).toHaveText('This file is not an EvoBloom profile.');
  await load('cut.json', text.replace('"largest"', '"large"'));
  await page.getByTestId('import-confirm').click();
  await expect(page.getByTestId('profile-note')).toHaveText(
    'This file was changed or cut short: it cannot be loaded.',
  );
  await load('profile.json', text);
  await shot('settings-import-confirm');
  await page.getByTestId('import-cancel').click();
  await expect(page.getByTestId('import-confirm')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Normal', exact: true }).first()).toBeChecked();
  await load('profile.json', text);
  await page.getByTestId('import-confirm').click();
  await expect(page.getByTestId('profile-note')).toHaveText('The profile is loaded.');
  await expect(page.getByRole('radio', { checked: true })).toHaveText([
    'Automatic',
    'Follow this device',
    'Largest',
    'English',
    'Follow the finger',
    'Normal',
  ]);
  await expect(page.locator('html')).toHaveAttribute('data-text', 'largest');
  await shot('settings-imported');
});
