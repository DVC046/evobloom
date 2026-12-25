// Sound recipes (docs/game/12-audio.md, the table: docs/game/compendium/ui-and-audio.md#sounds): what the browser's
// synthesiser (apps/client/src/audio) plays, as data. A `cue` answers a moment once; a `loop` runs under the title or a
// run, in a biome. Times are in ms (sound follows the audio clock, not the simulation's steps), pitch in Hz, semitones
// and cents (a hundredth of a semitone), gains from 0 to 1.
import { z } from 'zod';
import { ContentId } from './common';
import { Family } from './content';

const hz = z.number().min(20).max(12_000);
const ms = z.number().int().min(0).max(20_000);
const gain = z.number().min(0).max(1);
const semitones = z.number().int().min(-36).max(36);
const cents = z.number().int().min(-3600).max(3600);

const Wave = z.enum(['sine', 'triangle', 'square', 'sawtooth']);

/** A second oscillator swings the pitch (a bell): at `ratio` times it, by `depth` times it. */
const Fm = z.object({ ratio: z.number().min(0.1).max(16), depth: z.number().min(0.01).max(8) }).strict();

const ToneSource = z
  .object({
    kind: z.literal('tone'),
    wave: Wave,
    hz,
    /** Off the pitch: two voices a little apart beat softly. */
    detune: cents.optional(),
    /** The pitch slides so far, in so long. */
    bend: z
      .object({ cents, ms: ms.min(1) })
      .strict()
      .optional(),
    fm: Fm.optional(),
  })
  .strict();

const NoiseSource = z
  .object({ kind: z.literal('noise'), color: z.enum(['white', 'pink', 'brown']) })
  .strict();

const Filter = z
  .object({
    type: z.enum(['lowpass', 'highpass', 'bandpass']),
    hz,
    q: z.number().min(0.1).max(20).default(0.7),
    /** It moves to another frequency, in so long. */
    sweep: z
      .object({ hz, ms: ms.min(1) })
      .strict()
      .optional(),
  })
  .strict();

const voice = {
  source: z.discriminatedUnion('kind', [ToneSource, NoiseSource]),
  filter: Filter.optional(),
  gain,
};

/** A voice that sounds and ends: it rises in `attack`, stays for `hold`, falls in `decay`. */
export const NoteVoice = z
  .object({
    ...voice,
    env: z.object({ attack: ms.min(1), hold: ms, decay: ms.min(1) }).strict(),
    /** Its notes from the cue's beginning; one at once when left out. A loop's repeats place theirs. */
    notes: z
      .array(z.object({ at: ms, semitones }).strict())
      .min(1)
      .max(8)
      .optional(),
  })
  .strict();
export type NoteVoice = z.infer<typeof NoteVoice>;

/** A voice that never ends, moved slowly by its LFOs: `rate` in Hz, `depth` a part of what it moves. */
export const DroneVoice = z
  .object({
    ...voice,
    lfos: z
      .array(
        z
          .object({
            target: z.enum(['gain', 'filter']),
            rate: z.number().min(0.01).max(20),
            depth: z.number().min(0).max(0.9),
          })
          .strict(),
      )
      .max(2)
      .default([]),
  })
  .strict();
export type DroneVoice = z.infer<typeof DroneVoice>;

/** How the tones of a cue change by what the moment is about; what is left out stays the voice's own. */
export const Timbre = z
  .object({ semitones: semitones.optional(), wave: Wave.optional(), fm: Fm.optional() })
  .strict();
export type Timbre = z.infer<typeof Timbre>;

/** The kinds of an ecosystem event's effect (content.ts, `EcoEvent`; the client's test keeps them in step). */
export const EventKind = z.enum(['bloom', 'migration', 'surge']);
export type EventKind = z.infer<typeof EventKind>;

/**
 * The moments that have a sound: the simulation's events (game-core's `SimEvent` types; the client's test keeps them in
 * step) and the interface's tap. Each has exactly one cue (tools/validation, references.ts).
 */
export const SoundMoment = z.enum([
  'fed',
  'grew',
  'mutated',
  'energy_collected',
  'damaged',
  'warning_started',
  'discovered',
  'event_warned',
  'event_started',
  'event_ended',
  'pulse_fired',
  'ui_tap',
]);
export type SoundMoment = z.infer<typeof SoundMoment>;

export const CueSound = z
  .object({
    $schema: z.string().optional(),
    kind: z.literal('cue'),
    id: ContentId,
    on: SoundMoment,
    /** Heard from where it happens in the pool (pan and distance). */
    placed: z.boolean().default(false),
    voices: z.array(NoteVoice).min(1).max(4),
    /** A little randomness per play: up to so far either way. */
    jitter: z
      .object({ cents: z.number().int().min(0).max(300), gain: z.number().min(0).max(0.5) })
      .strict()
      .default({ cents: 0, gain: 0 }),
    /** What changes its tones: the creature's size class (so many semitones a class), a family, an event's kind. */
    by: z
      .discriminatedUnion('kind', [
        z.object({ kind: z.literal('size_class'), semitones: z.number().int().min(-7).max(-1) }).strict(),
        z.object({ kind: z.literal('family'), timbres: z.record(Family, Timbre) }).strict(),
        z.object({ kind: z.literal('event_kind'), timbres: z.record(EventKind, Timbre) }).strict(),
      ])
      .optional(),
    /** A short delay that repeats itself, each time `feedback` as loud. */
    echo: z
      .object({ ms: ms.min(20).max(1000), feedback: z.number().min(0).max(0.7), gain })
      .strict()
      .optional(),
    /** Everything else falls to this gain for so long. */
    duck: z
      .object({ gain, ms: ms.min(1) })
      .strict()
      .optional(),
  })
  .strict();
export type CueSound = z.infer<typeof CueSound>;

/** Notes that come again and again, never quite the same: after a wait, some of `semitones` together. */
export const LoopRepeat = z
  .object({
    voices: z
      .array(NoteVoice.omit({ notes: true }))
      .min(1)
      .max(3),
    every: z
      .object({ min: ms.min(100), max: ms })
      .strict()
      .refine((e) => e.min <= e.max, 'min is more than max'),
    semitones: z.array(semitones).min(1).max(12),
    together: z.number().int().min(1).max(4).default(1),
  })
  .strict()
  .refine((r) => r.together <= new Set(r.semitones).size, 'more notes together than there are semitones');
export type LoopRepeat = z.infer<typeof LoopRepeat>;

export const LoopSound = z
  .object({
    $schema: z.string().optional(),
    kind: z.literal('loop'),
    id: ContentId,
    bus: z.enum(['ambience', 'music']),
    biome: ContentId,
    /** Where it plays. */
    during: z.array(z.enum(['title', 'run'])).min(1),
    drones: z.array(DroneVoice).max(4).default([]),
    repeats: z.array(LoopRepeat).max(4).default([]),
  })
  .strict()
  .refine((l) => l.drones.length + l.repeats.length > 0, 'a loop needs a drone or a repeat');
export type LoopSound = z.infer<typeof LoopSound>;

export const Sound = z.discriminatedUnion('kind', [CueSound, LoopSound]);
export type Sound = z.infer<typeof Sound>;
