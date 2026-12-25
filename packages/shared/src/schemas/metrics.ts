// Playtest metrics (docs/systems/metrics.md, card M5.D3): the short list of events a player may opt in to send.
// No free text and nothing personal: content ids, counts, an outcome, a time, and a random id per install. The
// client's `platform/metrics.ts` builds and sends them; `apps/collector` checks each batch against this and keeps it.
import { z } from 'zod';
import { ContentId } from './common';
import { EndReason, type RunSummary } from './summary';

export const METRICS_VERSION = 1;

const count = z.int().nonnegative();
/** When it happened, in ms since 1970 (UTC): days since the first visit are counted from it. */
const at = z.int().nonnegative();

/** The game opened with the switch on, or the switch was turned on. */
export const Opened = z.object({ type: z.literal('opened'), at }).strict();

/** A run began: `run` counts the runs sent from this install, `first` is the profile's very first run. */
export const RunStarted = z
  .object({ type: z.literal('run_started'), at, run: count, first: z.boolean() })
  .strict();

/** A run ended: what its summary says of how it went, without its seed. */
export const RunEnded = z
  .object({
    type: z.literal('run_ended'),
    at,
    run: count,
    outcome: EndReason,
    /** Played time; a choice's time is none. */
    seconds: z.number().nonnegative(),
    sizeClass: count,
    /** Cards taken. */
    choices: count,
    mutations: z.array(z.object({ id: ContentId, rank: count }).strict()).max(16),
    /** Damage taken, by what dealt it. */
    hurtBy: z.array(z.object({ id: ContentId, damage: z.number().nonnegative() }).strict()).max(32),
    killedBy: ContentId.nullable(),
    /** What the run added to the archive (new to it, not only to the run). */
    found: z.array(ContentId).max(64),
  })
  .strict();

export const MetricEvent = z.discriminatedUnion('type', [Opened, RunStarted, RunEnded]);
export type MetricEvent = z.infer<typeof MetricEvent>;

/** The event types, in the order Settings lists them. */
export const METRIC_TYPES = [
  'opened',
  'run_started',
  'run_ended',
] as const satisfies readonly MetricEvent['type'][];

/** The most events one batch carries. */
export const BATCH_MAX = 50;

/** What the client sends at once. */
export const MetricsBatch = z
  .object({
    v: z.literal(METRICS_VERSION),
    /** 16 random hex digits, made on this device when the switch was first turned on. */
    install: z.string().regex(/^[0-9a-f]{16}$/),
    /** The game's version. */
    build: z.string().regex(/^[0-9A-Za-z.+-]{1,40}$/),
    events: z.array(MetricEvent).min(1).max(BATCH_MAX),
  })
  .strict();
export type MetricsBatch = z.infer<typeof MetricsBatch>;

/** The `run_ended` event of an ended run's summary and what it added to the archive. */
export function runEndedOf(
  summary: RunSummary,
  found: readonly string[],
  run: number,
  now: number,
): Extract<MetricEvent, { type: 'run_ended' }> {
  const tenth = (n: number) => Math.round(n * 10) / 10;
  return {
    type: 'run_ended',
    at: Math.round(now),
    run,
    outcome: summary.outcome ?? 'quit',
    seconds: tenth(summary.steps / 60),
    sizeClass: summary.sizeClass,
    choices: summary.choices,
    mutations: summary.mutations.slice(0, 16).map(({ id, rank }) => ({ id, rank })),
    hurtBy: summary.hurtBy.slice(0, 32).map(({ id, damage }) => ({ id, damage: tenth(damage) })),
    killedBy: summary.killedBy,
    found: found.slice(0, 64),
  };
}
