// The first session's lessons (docs/game/10-design-guidance.md#rules-of-thumb, docs/systems/simulation.md#lessons): a
// line at a time that watches the run and never changes it. game-core's lessons.ts follows them; the client shows them
// (M5.C4); the profile keeps those done.
import { z } from 'zod';
import { ContentId, TextKey } from './common';

/** The simulation's events a lesson may wait for (game-core's `SimEvent` types; its test keeps them in step). */
export const LessonEvent = z.enum([
  'fed',
  'eaten',
  'energy_collected',
  'grew',
  'evolution_ready',
  'mutated',
  'synergy_on',
  'warning_started',
  'damaged',
  'healed',
  'event_warned',
  'event_started',
  'module_entered',
  'objective_step',
  'discovered',
]);
export type LessonEvent = z.infer<typeof LessonEvent>;

/** What the screen lights up while a lesson shows: the client knows where each is. */
export const Highlight = z.enum([
  'move',
  'food',
  'energy',
  'size',
  'offer',
  'warning',
  'health',
  'objective',
]);
export type Highlight = z.infer<typeof Highlight>;

/** The device a hint is written for: the one used last decides (docs/game/14-controls.md#rules). */
export const HintDevice = z.enum(['touch', 'keys', 'mouse']);
export type HintDevice = z.infer<typeof HintDevice>;

/** So many of an event since the run began; `within` u of the creature's centre, when given. */
const onEvent = z
  .object({
    kind: z.literal('event'),
    event: LessonEvent,
    count: z.number().int().min(1).max(100),
    within: z.number().min(0.5).max(64).optional(),
  })
  .strict();

/** When a lesson may show: at once, or once an event came. */
export const LessonShows = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('start') }).strict(),
  onEvent,
]);
export type LessonShows = z.infer<typeof LessonShows>;

/** When a lesson is done: an event came so often, the creature swam so far (u) over the run, or it showed so long (steps). */
export const LessonDone = z.discriminatedUnion('kind', [
  onEvent,
  z.object({ kind: z.literal('swum'), distance: z.number().min(0.5).max(64) }).strict(),
  z.object({ kind: z.literal('shown'), steps: z.number().int().min(1).max(3600) }).strict(),
]);
export type LessonDone = z.infer<typeof LessonDone>;

export const Lesson = z
  .object({
    $schema: z.string().optional(),
    id: ContentId,
    /** Of lessons ready at once, the lowest shows first; one that comes later goes before those waiting. */
    order: z.number().int().min(1).max(99),
    /** The line, for every device. */
    text: TextKey,
    /** The line for one device, in its place. */
    devices: z.partialRecord(HintDevice, TextKey).optional(),
    lights: Highlight,
    shows: LessonShows,
    done: LessonDone,
  })
  .strict();
export type Lesson = z.infer<typeof Lesson>;
