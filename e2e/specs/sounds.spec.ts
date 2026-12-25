// The sound recipes in a real browser: each renders to something heard that never clips, and the gallery plays each.
import type { Sound } from '@eb/shared/schemas';
import { expect, test } from '../fixtures/test';

test('every recipe renders, heard and never clipping', async ({ page, game }) => {
  await game.open({ query: 'gallery' });
  const levels = await page.evaluate(async () => {
    // The dev server's own modules, so that what is measured is what the game plays.
    const load = (path: string) => import(/* @vite-ignore */ path);
    const { createSynth, playCue, startLoop } = await load('/src/audio/synth.ts');
    const { variantsOf } = await load('/src/audio/variants.ts');
    const url = performance
      .getEntriesByType('resource')
      .find((r) => r.name.includes('/game-data/src/index.ts'));
    const { SOUNDS } = (await load(url?.name ?? '')) as { SOUNDS: Sound[] };
    const { Rng } = await load(
      performance.getEntriesByType('resource').find((r) => r.name.includes('/shared/src/index.ts'))?.name ??
        '',
    );
    const out: { name: string; peak: number; loudest: number; end: number }[] = [];
    const RATE = 44_100;
    const measure = async (name: string, seconds: number, play: (ctx: OfflineAudioContext) => number) => {
      const ctx = new OfflineAudioContext(1, seconds * RATE, RATE);
      const end = play(ctx);
      const data = (await ctx.startRendering()).getChannelData(0);
      let peak = 0;
      let loudest = 0;
      // The loudest tenth of a second (RMS): what the ear takes for its loudness.
      for (let i = 0; i < data.length; i += RATE / 10) {
        let sum = 0;
        for (let k = i; k < Math.min(i + RATE / 10, data.length); k++) {
          const v = data[k] ?? 0;
          sum += v * v;
          peak = Math.max(peak, Math.abs(v));
        }
        loudest = Math.max(loudest, Math.sqrt(sum / (RATE / 10)));
      }
      out.push({ name, peak, loudest, end });
    };
    for (const sound of SOUNDS)
      if (sound.kind === 'loop')
        await measure(sound.id, 40, (ctx) => {
          startLoop(createSynth(ctx, new Rng(1)), sound, 0, ctx.destination).schedule(40);
          return 0;
        });
      else
        for (const { name, about } of variantsOf(sound))
          await measure(`${sound.id} ${name}`, 5, (ctx) =>
            playCue(createSynth(ctx, new Rng(1)), sound, about, 0, ctx.destination),
          );
    return out;
  });
  console.table(levels);
  expect(levels.length).toBeGreaterThan(14);
  for (const { name, peak, loudest, end } of levels) {
    expect(loudest, `${name} is heard`).toBeGreaterThan(0.01);
    expect(peak, `${name} does not clip`).toBeLessThan(0.95);
    expect(end, `${name} ends`).toBeLessThan(5);
  }
  // docs/game/12-audio.md: a warning is louder than the bed and the music, before any bus.
  const of = (id: string) => levels.find((l) => l.name.startsWith(id))?.loudest ?? 0;
  expect(of('sfx_warn')).toBeGreaterThan(2 * Math.max(of('amb_pools'), of('mus_pools')));
});

test('the gallery plays each recipe', async ({ page, game }) => {
  await game.open({ query: 'gallery' });
  const buttons = page.locator('[data-piece="sounds"] button');
  await expect(buttons.first()).toBeVisible();
  const ids = await buttons.evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset.sound ?? ''));
  expect(new Set(ids).size).toBe(14);
  for (let i = 0; i < ids.length; i++) {
    const button = buttons.nth(i);
    await button.click();
    if (await button.getAttribute('aria-pressed')) {
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'false');
    } else
      await expect(page.locator('[data-last]')).toHaveAttribute(
        'data-last',
        ((await button.textContent()) ?? '').trim(),
      );
  }
});
