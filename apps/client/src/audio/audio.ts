// The game's audio on the page (docs/systems/audio.md#on-the-page): when it may sound at all, and what the shell and the run
// tell it. Small, since the title loads it: the mixer and the recipes come with the first touch.
import type { SoundMoment } from '@eb/shared/schemas';
import { useSettings } from '../settings/settings';
import type { Mixer } from './mixer';
import type { Heard } from './place';
import type { CueAbout } from './plan';

/** The loops' notes are placed so far ahead (s), looked at so often (ms). */
const AHEAD = 1.5;
const LOOK = 500;

let ctx: AudioContext | null = null;
let mixer: Mixer | null = null;
let touched = false;
let loading = false;
let biome: string | null = null;
let paused = false;
const started: Partial<Record<SoundMoment, number>> = {};

const silent = () => useSettings.getState().muted || document.hidden;

/** Makes the mix what the settings, the page and the run ask for. Muted or hidden, the context itself stands still. */
function follow(): void {
  if (!touched) return;
  if (!ctx) {
    if (silent() || typeof AudioContext === 'undefined') return;
    ctx = new AudioContext();
  }
  if (silent()) {
    void ctx.suspend().catch(() => undefined);
    return;
  }
  // Refused outside a gesture: the next touch asks again.
  if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
  if (!mixer) {
    void load(ctx);
    return;
  }
  mixer.setLevels(useSettings.getState());
  mixer.setPaused(paused);
  mixer.setPool(biome);
  mixer.schedule(ctx.currentTime + AHEAD);
}

async function load(on: AudioContext): Promise<void> {
  if (loading) return;
  loading = true;
  try {
    const { createMixer } = await import('./mixer');
    mixer = createMixer(on, useSettings.getState());
    setInterval(() => mixer?.schedule(on.currentTime + AHEAD), LOOK);
    follow();
  } catch {
    // Offline, perhaps: the game plays on in silence and the next touch tries again.
  } finally {
    loading = false;
  }
}

/** Plays the sound of a moment, if anything may be heard now. */
export function hear(on: SoundMoment, about: CueAbout = {}, heard?: Heard): void {
  if (!mixer || ctx?.state !== 'running' || silent()) return;
  if (mixer.play(on, about, heard)) started[on] = (started[on] ?? 0) + 1;
}

/** A run's pool is on screen; null when it is left. */
export function setPool(of: string | null): void {
  biome = of;
  if (of === null) paused = false;
  follow();
}

export function setPaused(now: boolean): void {
  if (now === paused) return;
  paused = now;
  follow();
}

/** Listens to the page from now on: the first touch or key, every button, the settings, the tab. Once, at the start. */
export function startAudio(): void {
  const touch = () => {
    // A phone call or another app may have stopped the context: any touch brings it back.
    if (touched && mixer && ctx?.state === 'running') return;
    touched = true;
    follow();
  };
  // A finger's `pointerdown` is no permission to sound yet; its `pointerup` is.
  for (const type of ['pointerup', 'keydown'] as const) window.addEventListener(type, touch, true);
  window.addEventListener(
    'click',
    (e) => {
      if (e.target instanceof Element && e.target.closest('button')) hear('ui_tap');
    },
    true,
  );
  document.addEventListener('visibilitychange', follow);
  useSettings.subscribe(follow);
}

/** For the dev handle: the context's state (null before the first touch), what loops, how often each moment sounded. */
export function audioStats() {
  return { state: ctx?.state ?? null, paused, loops: mixer?.loops() ?? [], started: { ...started } };
}
