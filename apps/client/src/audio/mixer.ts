// The mix (docs/systems/audio.md#the-mix): the recipes played through the buses, on any context (an offline one renders
// the same). It knows neither the page nor the run: audio.ts tells it what happens.
import { SOUNDS } from '@eb/game-data';
import { Rng } from '@eb/shared';
import type { CueSound, LoopSound, Settings, SoundMoment } from '@eb/shared/schemas';
import type { Heard } from './place';
import type { CueAbout } from './plan';
import { createSynth, type PlayingLoop, playCue, startLoop } from './synth';

export type Levels = Pick<Settings, 'music' | 'effects'>;

/** Seconds: how fast a level follows its setting, a loop comes in and goes out, and the rest returns after a duck. */
const FOLLOW = 0.03;
const FADE_IN = 1.5;
const FADE_OUT = 1;
const RETURN = 0.25;
/** The same moment again within so many seconds is one sound. */
const SAME = 0.03;

const CENTRE: Heard = { pan: 0, gain: 1 };

/** A setting in percent as a gain: the ear hears a square as an even slope. */
const gainOf = (percent: number) => (percent / 100) ** 2;

export interface Mixer {
  setLevels(levels: Levels): void;
  /** All of the pool falls silent; the interface is still heard. */
  setPaused(paused: boolean): void;
  /** The pool of this biome is on screen, or none: its loops play, the others fade. */
  setPool(biome: string | null): void;
  /** Places the loops' notes that begin before `until` (the context's seconds). */
  schedule(until: number): void;
  /** Plays the cue of a moment now; false when it stays silent. */
  play(on: SoundMoment, about: CueAbout, heard?: Heard): boolean;
  /** The ids of the loops that play. */
  loops(): string[];
}

export function createMixer(ctx: BaseAudioContext, levels: Levels): Mixer {
  const synth = createSynth(ctx, new Rng('audio'));
  const cues = new Map<SoundMoment, CueSound>();
  const beds: LoopSound[] = [];
  for (const sound of SOUNDS) {
    if (sound.kind === 'cue') cues.set(sound.on, sound);
    else beds.push(sound);
  }

  const bus = (to: AudioNode, level = 1) => {
    const node = ctx.createGain();
    node.gain.value = level;
    node.connect(to);
    return node;
  };
  // Many sounds at once are held under the ceiling instead of clipping.
  const out = ctx.createDynamicsCompressor();
  out.threshold.value = -3;
  out.knee.value = 0;
  out.ratio.value = 20;
  out.attack.value = 0.003;
  out.release.value = 0.1;
  out.connect(ctx.destination);
  const pool = bus(out);
  const ducked = bus(pool);
  const music = bus(ducked, gainOf(levels.music));
  const own = () => gainOf(levels.effects);
  const ambience = bus(ducked, own());
  const effects = bus(ducked, own());
  /** What ducks the rest is not ducked itself. */
  const front = bus(pool, own());
  const ui = bus(out, own());

  const follow = (node: GainNode, level: number) => node.gain.setTargetAtTime(level, ctx.currentTime, FOLLOW);

  const playing = new Map<string, PlayingLoop>();
  /** When each moment was last heard, and when that sound is over. */
  const last = new Map<SoundMoment, { at: number; end: number }>();

  return {
    setLevels(next) {
      follow(music, gainOf(next.music));
      for (const node of [ambience, effects, front, ui]) follow(node, gainOf(next.effects));
    },
    setPaused(paused) {
      follow(pool, paused ? 0 : 1);
    },
    setPool(biome) {
      const during = biome === null ? 'title' : 'run';
      const fit = beds.filter((l) => l.during.includes(during));
      // Out of a run there is no biome: the first that has something for the title speaks for the game.
      const of = biome ?? fit[0]?.biome;
      const wanted = fit.filter((l) => l.biome === of);
      for (const [id, loop] of playing)
        if (!wanted.some((l) => l.id === id)) {
          loop.stop(FADE_OUT);
          playing.delete(id);
        }
      for (const loop of wanted) {
        if (playing.has(loop.id)) continue;
        const now = ctx.currentTime;
        const level = bus(loop.bus === 'music' ? music : ambience, 0);
        level.gain.setValueAtTime(0, now);
        level.gain.linearRampToValueAtTime(1, now + FADE_IN);
        playing.set(loop.id, startLoop(synth, loop, now, level));
      }
    },
    schedule(until) {
      for (const loop of playing.values()) loop.schedule(until);
    },
    play(on, about, heard = CENTRE) {
      const cue = cues.get(on);
      const { pan, gain } = cue?.placed ? heard : CENTRE;
      if (!cue || gain <= 0) return false;
      const now = ctx.currentTime;
      const before = last.get(on);
      // Two warnings at once are two dangers, each from its side; a rare find is never two at a time.
      if (before && on !== 'warning_started' && now - before.at < SAME) return false;
      if (before && on === 'discovered' && now < before.end) return false;

      let to: AudioNode = on === 'ui_tap' ? ui : cue.duck ? front : effects;
      if (cue.placed) {
        const side = ctx.createStereoPanner();
        side.pan.value = pan;
        side.connect(to);
        to = bus(side, gain);
      }
      last.set(on, { at: now, end: playCue(synth, cue, about, now, to) });
      if (cue.duck) {
        ducked.gain.cancelScheduledValues(now);
        ducked.gain.setTargetAtTime(cue.duck.gain, now, FOLLOW);
        ducked.gain.setTargetAtTime(1, now + cue.duck.ms / 1000, RETURN);
      }
      return true;
    },
    loops: () => [...playing.keys()],
  };
}
