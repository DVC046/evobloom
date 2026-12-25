// The first session (docs/systems/lessons.md#on-screen): a new profile's gentle run teaches one line at a time, for the
// thumb or the keys, and the next run, after a reload too, shows none.
import type { Page } from '@playwright/test';
import { GameDriver, type RunState } from '../fixtures/driver';
import { bringPredator, callEvent, calm } from '../fixtures/stage';
import { expect, test } from '../fixtures/test';

const ALL = ['beware', 'eat', 'evolve', 'grow', 'swim'];
const learned = (id: string) => (state: RunState) => state.learned.includes(id);

const savedLessons = (page: Page) =>
  page.evaluate(() => {
    const { profile } = JSON.parse(localStorage.getItem('eb.profile') ?? '{}');
    return [...(profile?.lessons ?? [])].sort();
  });

/** The line whole in the window, above the thumb's 40 % on the upright phone, clear of the bar and of the event. */
const misplaced = (page: Page) =>
  page.evaluate(() => {
    const line = document.querySelector('[data-testid="hud-lesson"]');
    if (!line) return ['no line'];
    const a = line.getBoundingClientRect();
    const column = document.querySelector('[data-layout="column"]') !== null;
    const wrong: string[] = [];
    if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight * (column ? 0.6 : 1))
      wrong.push('out');
    if (line.scrollWidth > line.clientWidth + 1) wrong.push('cut');
    for (const part of document.querySelectorAll(
      '.eb-hud-vitals, .eb-hud-objective, .eb-hud-pause, .eb-hud-event',
    )) {
      const b = part.getBoundingClientRect();
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
        wrong.push(`covers ${part.className}`);
    }
    // Nor over the creature, which the camera keeps in the middle.
    const mark = document.querySelector('[data-mark="creature"]')?.getBoundingClientRect();
    if (mark && a.bottom > mark.top + mark.height / 4 && a.top < mark.bottom)
      wrong.push('covers the creature');
    return wrong;
  });

/** Once it has come in, so that a shot shows it whole. */
const still = (page: Page) =>
  page
    .getByTestId('hud-lesson')
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => undefined))));

for (const by of ['touch', 'keys'] as const)
  test(`a new profile learns the five lessons by ${by}, and its second run shows none`, async ({
    page,
    gl,
    hasTouch,
    shot,
  }) => {
    test.skip(by === 'touch' && !hasTouch, 'this screen has no touch');
    const game = new GameDriver(page, gl, by === 'touch');
    const line = page.getByTestId('hud-lesson');
    const first = await game.playFromTitle();
    expect(first).toMatchObject({ gentle: true, lesson: 'swim' });
    await expect(line).toHaveAttribute('data-lesson', 'swim');
    // A key pressed says keys, whatever the screen.
    if (by === 'keys') await page.keyboard.press('KeyD');
    await expect(line).toContainText(by === 'touch' ? 'Drag anywhere' : 'WASD');
    await expect(page.locator('[data-mark="creature"]')).toHaveCount(1);
    expect(await misplaced(page)).toEqual([]);

    // Swimming, eating and growing: each line goes as it is done.
    await game.feedUntil(learned('swim'), { stopAtOffer: true });
    let state = await game.feedUntil((s) => s.offer !== null, { stopAtOffer: true });
    expect(state.learned).toEqual(expect.arrayContaining(['swim', 'eat']));

    // The first offer: its line stands with the cards, and no other over them.
    const taught = page.getByTestId('choice-lesson');
    await expect(taught).toBeVisible();
    await expect(taught).toHaveText(by === 'touch' ? /^Tap a card/ : /^Press 1, 2 or 3/);
    await expect(line).toHaveCount(0);
    await shot(`lessons-evolve-${by}`);
    state = await game.choose(0);
    await game.feedUntil((s) => learned('evolve')(s) && learned('grow')(s));

    // A danger near: its line comes, whatever else waits, and goes by itself.
    if (!learned('beware')(await game.state())) {
      if ((await game.state()).lesson !== 'beware') {
        await bringPredator(page);
        await expect.poll(async () => (await game.state()).lesson, { timeout: 30_000 }).toBe('beware');
      }
      await calm(page);
      await expect.poll(async () => (await game.state()).learned, { timeout: 60_000 }).toContain('beware');
    }
    expect([...(await game.state()).learned].sort()).toEqual(ALL);
    await expect(line).toHaveCount(0);
    await expect.poll(() => savedLessons(page)).toEqual(ALL);

    // The second run, in a later visit: an own pool, and not a line.
    await page.getByTestId('pause').click();
    await page.getByTestId('leave').click();
    await expect.poll(() => game.screen()).toBe('result');
    const second = await game.playFromTitle();
    expect(second.gentle).toBe(false);
    await game.runOn(120);
    expect(await game.state()).toMatchObject({ lesson: null, learned: [] });
    await expect(line).toHaveCount(0);
  });

for (const lang of ['en', 'qps'])
  test(`the lines stand clear of the bar, the thumb and an event, and can be skipped (${lang})`, async ({
    page,
    game,
    shot,
    hasTouch,
  }) => {
    await game.playFromTitle(`lang=${lang}`);
    await game.hold();
    const line = page.getByTestId('hud-lesson');
    const skip = async () => {
      const button = page.getByTestId('skip-lesson');
      await (hasTouch ? button.tap() : button.click());
    };
    await expect(line).toHaveAttribute('data-lesson', 'swim');
    for (const id of ['swim', 'eat', 'grow']) {
      await expect(line).toHaveAttribute('data-lesson', id);
      await still(page);
      expect(await misplaced(page), id).toEqual([]);
      if (id === 'grow') {
        await calm(page);
        await callEvent(page, 'bloom');
        await game.runOn(30);
        await expect(page.getByTestId('hud-event')).toHaveAttribute('data-phase', 'warned');
        await expect(line).toHaveAttribute('data-lesson', id);
        expect(await misplaced(page), 'under an event').toEqual([]);
      }
      await shot(`lessons-${id}-${lang}`);
      await skip();
    }
    await expect(line).toHaveCount(0);
    await bringPredator(page);
    await game.unpace();
    await expect(line).toHaveAttribute('data-lesson', 'beware', { timeout: 30_000 });
    await game.hold();
    await still(page);
    expect(await misplaced(page), 'beware').toEqual([]);
    await shot(`lessons-beware-${lang}`);
    await skip();
    await expect(line).toHaveCount(0);
    await expect.poll(() => savedLessons(page)).toEqual(['beware', 'eat', 'grow', 'swim']);
  });
