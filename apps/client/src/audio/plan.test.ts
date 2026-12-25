// Recipes as notes: what a moment is about changes them, a play's randomness stays small and its chord in tune.
import type { SimEvent } from '@eb/game-core';
import { SOUNDS_BY_ID } from '@eb/game-data';
import { Rng } from '@eb/shared';
import type { CueSound, EcoEvent, EventKind, LoopSound, SoundMoment } from '@eb/shared/schemas';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { EVENT_SOUNDS } from '../ui/hud/sounds';
import { pitch, planCue, planRepeat } from './plan';

const cue = (id: string) => {
  const sound = SOUNDS_BY_ID[id];
  if (sound?.kind !== 'cue') throw new Error(`no cue ${id}`);
  return sound as CueSound;
};
const loop = (id: string) => {
  const sound = SOUNDS_BY_ID[id];
  if (sound?.kind !== 'loop') throw new Error(`no loop ${id}`);
  return sound as LoopSound;
};

describe('the sound schema', () => {
  it("names the simulation's own events and event kinds", () => {
    expectTypeOf<Exclude<SoundMoment, 'ui_tap'>>().toExtend<SimEvent['type']>();
    expectTypeOf<EventKind>().toEqualTypeOf<EcoEvent['effect']['kind']>();
  });

  it("agrees with the HUD about an event's three sounds", () => {
    for (const [moment, id] of Object.entries(EVENT_SOUNDS)) expect(cue(id).on).toBe(moment);
  });
});

describe('a cue', () => {
  it('is lower for a bigger creature', () => {
    const at = (sizeClass: number) => planCue(cue('sfx_feed'), { sizeClass }, new Rng(1))[0]?.semitones ?? 0;
    expect(at(3)).toBeLessThan(at(1));
  });

  it('has a timbre for each family, the same three rising notes', () => {
    const chime = (family: 'energy' | 'defense') => planCue(cue('sfx_mutation'), { family }, new Rng(1));
    const [energy, defense] = [chime('energy'), chime('defense')];
    expect(energy[0]?.voice.source).not.toEqual(defense[0]?.voice.source);
    const rise = (notes: typeof energy) =>
      notes.slice(0, 3).map((n) => Math.round(n.semitones - (notes[0]?.semitones ?? 0)));
    expect(rise(energy)).toEqual([0, 7, 12]);
    expect(rise(defense)).toEqual([0, 7, 12]);
  });

  it('differs a little at each play, all its notes together', () => {
    const rng = new Rng(1);
    const warn = cue('sfx_warn');
    const plays = Array.from({ length: 20 }, () => planCue(warn, {}, rng));
    expect(new Set(plays.map((p) => p[0]?.semitones)).size).toBe(20);
    for (const [first, second] of plays) {
      expect(Math.abs(first?.semitones ?? 9)).toBeLessThanOrEqual(warn.jitter.cents / 100);
      expect((second?.semitones ?? 0) - (first?.semitones ?? 0)).toBeCloseTo(5);
    }
  });
});

describe("a loop's repeat", () => {
  it('waits within its bounds and never doubles a note of a chord', () => {
    const [pad] = loop('mus_pools').repeats;
    if (!pad) throw new Error('no pad');
    const rng = new Rng(1);
    for (let i = 0; i < 100; i++) {
      const { wait, notes } = planRepeat(pad, rng);
      expect(wait).toBeGreaterThanOrEqual(pad.every.min / 1000);
      expect(wait).toBeLessThanOrEqual(pad.every.max / 1000);
      expect(new Set(notes.map((n) => n.semitones)).size).toBe(pad.together);
    }
  });
});

it('an octave is twice the pitch', () => {
  expect(pitch(440, 12)).toBeCloseTo(880);
});
