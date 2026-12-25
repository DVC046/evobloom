// The smoke: the shell loads in every screen class, names its renderer and fits its window.
import { expect, test } from '../fixtures/test';

const LAYOUTS: Record<string, string> = {
  phone: 'phone/column',
  small: 'phone/column',
  sideways: 'phone/sideways',
  tablet: 'tablet/wide',
  desktop: 'desktop/docked',
  webgl2: 'phone/column',
  firefox: 'desktop/docked',
  webkit: 'phone/column',
};

test('the title fits its screen class and names its renderer', async ({ page, game, shot, gl }, testInfo) => {
  await game.open();
  expect(await game.screen()).toBe('title');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('EvoBloom');

  const app = page.locator('[data-layout]');
  const seen = `${await app.getAttribute('data-class')}/${await app.getAttribute('data-layout')}`;
  expect(seen).toBe(LAYOUTS[testInfo.project.name]);

  const renderer = await game.renderer();
  expect(gl === 'webgl2' ? ['webgl2'] : ['webgpu', 'webgl2']).toContain(renderer.backend);
  await expect(page.locator('[data-renderer]')).toHaveAttribute('data-renderer', renderer.backend);

  // Nothing scrolls, and every word and button of the title is inside the window.
  const outside = await page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const parts = [...document.querySelectorAll('.eb-title-brand > *, .eb-title-actions > *')];
    return {
      scrolls: scrollWidth > innerWidth || scrollHeight > innerHeight,
      parts: parts.filter((p) => {
        const r = p.getBoundingClientRect();
        return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight;
      }).length,
    };
  });
  expect(outside).toEqual({ scrolls: false, parts: 0 });
  await shot('smoke-title');
});

test('the layout follows the window when a phone is turned', async ({ page, game }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await game.open();
  const app = page.locator('[data-layout]');
  await expect(app).toHaveAttribute('data-layout', 'column');
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(app).toHaveAttribute('data-layout', 'sideways');
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(app).toHaveAttribute('data-layout', 'docked');
});

test('with reduced motion the pool is drawn and then holds still', async ({ page, game }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open();
  const first = await game.renderer();
  expect(['webgpu', 'webgl2']).toContain(first.backend);
  // Render on demand: once settled, an idle title asks for no more frames (a loop would draw thirty).
  await page.waitForTimeout(500);
  const settled = (await game.renderer()).frames;
  await page.waitForTimeout(500);
  expect((await game.renderer()).frames - settled).toBeLessThanOrEqual(1);
});

test('the settings survive a reload, and `?fresh` neither reads nor changes them', async ({ page, game }) => {
  const chosen = page.getByRole('radiogroup', { name: 'Language' }).getByRole('radio', { checked: true });
  const openSettings = async (query?: string) => {
    await game.open({ query });
    await page.getByTestId('open-settings').click();
  };
  await openSettings();
  await expect(chosen).toHaveText('Follow this device');
  await page.getByRole('radio', { name: 'English' }).click();
  await openSettings();
  await expect(chosen).toHaveText('English');

  await openSettings('fresh');
  await expect(chosen).toHaveText('Follow this device');
  await page.getByTestId('back').click();
  await expect(page.locator('[data-saves]')).toHaveAttribute('data-saves', 'none');
  await openSettings();
  await expect(chosen).toHaveText('English');
});

test('a profile that cannot be read is kept aside, and the title says so', async ({ page, game, shot }) => {
  await game.open();
  await expect(page.locator('[data-saves]')).toHaveAttribute('data-saves', 'device');
  // Both copies break: the one in the database and the one in localStorage.
  await page.evaluate(async () => {
    localStorage.setItem('eb.profile', 'broken');
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('evobloom');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const change = open.result.transaction('texts', 'readwrite');
        change.objectStore('texts').put('broken', 'eb.profile');
        change.oncomplete = () => {
          open.result.close();
          resolve();
        };
      };
    });
  });
  await game.open({ query: 'lang=qps' });
  const notice = page.locator('[data-save-problem="set_aside"]');
  await expect(notice).toBeInViewport({ ratio: 1 });
  await game.renderer();
  await shot('smoke-set-aside-qps');
  expect(await page.evaluate(() => localStorage.getItem('eb.profile.aside.1'))).toBe('broken');
  await game.open();
  await expect(notice).toHaveCount(0);
});

test('settings open and close, and the pseudo-locale shows long text', async ({ page, game, shot }) => {
  await game.open({ query: 'lang=qps' });
  await page.getByTestId('open-settings').click();
  expect(await game.screen()).toBe('settings');
  await shot('smoke-settings-qps');
  await page.getByTestId('back').click();
  expect(await game.screen()).toBe('title');
});
