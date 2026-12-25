// What a recipe plays, before any node is made (docs/systems/audio.md): the notes of a cue for what the moment is
// about, and the next notes of a loop's repeat. Numbers only, so that it is tested without Web Audio.
import type { Rng } from '@eb/shared';
import type { CueSound, EventKind, Family, LoopRepeat, NoteVoice, Timbre } from '@eb/shared/schemas';

/** What a moment is about; a recipe reads what its `by` asks for. */
export interface CueAbout {
  readonly sizeClass?: number;
  readonly family?: Family;
  readonly eventKind?: EventKind;
}

/** One note to play: `at` in seconds from the cue's beginning. */
export interface PlannedNote {
  readonly voice: Omit<NoteVoice, 'notes'>;
  readonly at: number;
  readonly semitones: number;
  readonly gain: number;
}

/** The frequency so many semitones (a fraction for cents) from `hz`. */
export const pitch = (hz: number, semitones: number): number => hz * 2 ** (semitones / 12);

function timbreOf({ by }: CueSound, about: CueAbout): Timbre {
  if (by?.kind === 'size_class') return { semitones: by.semitones * (about.sizeClass ?? 0) };
  if (by?.kind === 'family') return (about.family && by.timbres[about.family]) ?? {};
  if (by?.kind === 'event_kind') return (about.eventKind && by.timbres[about.eventKind]) ?? {};
  return {};
}

function coloured(voice: NoteVoice, { wave, fm }: Timbre): NoteVoice {
  if (voice.source.kind !== 'tone') return voice;
  return { ...voice, source: { ...voice.source, ...(wave && { wave }), ...(fm && { fm }) } };
}

/** The notes of one play of a cue: one draw of its randomness for all of them, so that a chord stays in tune. */
export function planCue(cue: CueSound, about: CueAbout, rng: Rng): PlannedNote[] {
  const timbre = timbreOf(cue, about);
  const shift = (timbre.semitones ?? 0) + (cue.jitter.cents * rng.range(-1, 1)) / 100;
  const level = 1 + cue.jitter.gain * rng.range(-1, 1);
  return cue.voices.flatMap((voice) =>
    (voice.notes ?? [{ at: 0, semitones: 0 }]).map((note) => ({
      voice: coloured(voice, timbre),
      at: note.at / 1000,
      semitones: note.semitones + shift,
      gain: Math.min(voice.gain * level, 1),
    })),
  );
}

/** The next turn of a repeat: how long to wait for it (seconds), then its notes, no two alike. */
export function planRepeat(repeat: LoopRepeat, rng: Rng): { wait: number; notes: PlannedNote[] } {
  const wait = rng.range(repeat.every.min, repeat.every.max) / 1000;
  const left = [...new Set(repeat.semitones)];
  const notes: PlannedNote[] = [];
  for (let i = 0; i < repeat.together; i++) {
    const [semitones = 0] = left.splice(rng.int(0, left.length - 1), 1);
    for (const voice of repeat.voices) notes.push({ voice, at: 0, semitones, gain: voice.gain });
  }
  return { wait, notes };
}
