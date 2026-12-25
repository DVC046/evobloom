// The game's audio (docs/systems/audio.md): every moment of the table heard in a run, nothing before the first touch, when
// muted, hidden or paused; and the mix rendered offline: a warning above the music, the chime above all.
import type { Page } from '@playwright/test';
import { bringPredator, callEvent, calm, goToEvent } from '../fixtures/stage';
import { expect, test } from '../fixtures/test';

/** Every moment with a sound (`SoundMoment`): the table of docs/game/compendium/ui-and-audio.md#sounds. */
const MOMENTS = [
  ...['fed', 'grew', 'mutated', 'energy_collected', 'damaged', 'warning_started', 'discovered'],
  ...['event_warned', 'event_started', 'event_ended', 'pulse_fired', 'ui_tap'],
];

const hide = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => h });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

/** The event of the pool is over in half a second. */
const endEvent = (page: Page) =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    world.director.now.ends = world.step + 30;
  });

/** The creature is whole again at every frame: what lives there may bite it, and the run goes on. */
const keepWhole = (page: Page) =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { creature } = currentSession().world;
    const hold = () => {
      creature.health = creature.maxHealth;
      requestAnimationFrame(hold);
    };
    hold();
  });

test('a run sounds each moment of the table, and nothing before a touch', async ({ page, game }) => {
  const heard = (moment: string) =>
    expect
      .poll(async () => (await game.audio()).started[moment] ?? 0, { message: moment, timeout: 60_000 })
      .toBeGreaterThan(0);

  await game.play('first_pool', 51, 'unlock=all&adapt=electric_membrane');
  await calm(page);
  await keepWhole(page);
  await callEvent(page, 'surge');
  await game.waitFor('event_warned');
  expect(await game.audio()).toEqual({ state: null, paused: false, loops: [], started: {} });

  // The first touch: the bed and the music begin.
  await page.getByTestId('pause').click();
  await expect.poll(async () => (await game.audio()).state).toBe('running');
  await expect.poll(async () => (await game.audio()).loops.sort()).toEqual(['amb_pools', 'mus_pools']);
  expect((await game.audio()).paused).toBe(true);
  await page.getByTestId('resume').click();
  await heard('ui_tap');
  expect((await game.audio()).paused).toBe(false);

  // A hidden tab stands still, and comes back.
  await hide(page, true);
  await expect.poll(async () => (await game.audio()).state).toBe('suspended');
  await hide(page, false);
  await expect.poll(async () => (await game.audio()).state).toBe('running');

  // The surge brings the rare swimmer. The event that warned before the touch was not heard: another is called.
  await heard('event_started');
  await goToEvent(page);
  await heard('discovered');
  await endEvent(page);
  await heard('event_ended');
  await callEvent(page, 'bloom');
  await heard('event_warned');

  await game.feedUntil((s) => (s.events.mutated ?? 0) > 0 && (s.events.grew ?? 0) > 0);
  for (const moment of ['fed', 'energy_collected', 'grew', 'mutated', 'pulse_fired']) await heard(moment);
  await bringPredator(page);
  await heard('warning_started');
  await heard('damaged');
  expect(Object.keys((await game.audio()).started).sort()).toEqual([...MOMENTS].sort());
});

test('muted, nothing sounds, also after a reload', async ({ page, game }) => {
  await game.open();
  await page.getByTestId('open-settings').click();
  await expect.poll(async () => (await game.audio()).loops).toEqual(['mus_pools']);
  const mute = page.getByRole('switch', { name: 'Mute everything' });
  await mute.click();
  await expect.poll(async () => (await game.audio()).state).toBe('suspended');
  const { started } = await game.audio();
  await page.getByTestId('back').click();
  await page.getByTestId('open-settings').click();
  expect((await game.audio()).started).toEqual(started);

  await game.play('first_pool', 51);
  await game.feedUntil((s) => (s.events.fed ?? 0) > 0);
  expect(await game.audio()).toEqual({ state: null, paused: false, loops: [], started: {} });

  await game.open();
  await page.getByTestId('open-settings').click();
  await mute.click();
  await expect.poll(async () => (await game.audio()).state).toBe('running');
});

test('in the mix a warning is louder than the music, and all else ducks under the chime', async ({
  page,
  game,
}) => {
  await game.open();
  const mix = await page.evaluate(async () => {
    const path = '/src/audio/mixer.ts';
    const { createMixer } = await import(/* @vite-ignore */ path);
    const RATE = 44_100;
    type Mix = ReturnType<typeof createMixer>;
    /** The loudest tenth of a second (RMS, both ears) from `from` to `to` s, and the highest peak. */
    const render = async (
      to: number,
      act: (mix: Mix, at: (s: number, then: () => void) => void) => void,
      from = 0,
    ) => {
      const ctx = new OfflineAudioContext(2, to * RATE, RATE);
      // As the settings are at first (profile.ts).
      const mix = createMixer(ctx, { music: 70, effects: 80 });
      act(mix, (s, then) => {
        void ctx.suspend(s).then(() => {
          then();
          return ctx.resume();
        });
      });
      const buffer = await ctx.startRendering();
      const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
      let loudest = 0;
      let peak = 0;
      for (let i = Math.round(from * RATE); i < left.length; i += RATE / 10) {
        let sum = 0;
        for (let k = i; k < Math.min(i + RATE / 10, left.length); k++) {
          const l = left[k] ?? 0;
          const r = right[k] ?? 0;
          sum += (l * l + r * r) / 2;
          peak = Math.max(peak, Math.abs(l), Math.abs(r));
        }
        loudest = Math.max(loudest, Math.sqrt(sum / (RATE / 10)));
      }
      return { loudest, peak };
    };
    const loops = (mix: Mix, to: number) => {
      mix.setPool('primordial_pools');
      mix.schedule(to);
    };
    const musicOnly = (mix: Mix) => {
      mix.setLevels({ music: 70, effects: 0 });
      loops(mix, 9);
    };
    const crowd = (mix: Mix) => {
      for (const on of ['warning_started', 'damaged', 'event_warned', 'pulse_fired', 'grew', 'mutated'])
        mix.play(on, {});
    };
    return {
      loops: await render(30, (m) => loops(m, 30)),
      warning: await render(2, (m) => m.play('warning_started', {})),
      // A hunter at the edge of the phone's view.
      aside: await render(2, (m) => m.play('warning_started', {}, { pan: 0.76, gain: 0.83 })),
      paused: await render(
        6,
        (m) => {
          loops(m, 6);
          m.setPaused(true);
        },
        1,
      ),
      crowd: await render(3, crowd),
      // The music alone, as the chime rings unheard (effects at 0), and the same moment without it.
      ducked: await render(
        9,
        (m, at) => {
          musicOnly(m);
          at(8, () => m.play('mutated', {}));
        },
        8.2,
      ),
      same: await render(9, musicOnly, 8.2),
    };
  });
  console.table(mix);
  expect(mix.warning.loudest).toBeGreaterThan(2 * mix.loops.loudest);
  expect(mix.aside.loudest).toBeGreaterThan(1.5 * mix.loops.loudest);
  expect(mix.paused.loudest).toBeLessThan(0.0005);
  expect(mix.crowd.peak).toBeLessThan(1);
  expect(mix.same.loudest).toBeGreaterThan(0.002);
  expect(mix.ducked.loudest).toBeLessThan(0.6 * mix.same.loudest);
});
