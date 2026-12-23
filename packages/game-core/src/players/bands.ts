// What many runs of one scripted player come to, and the bands it stays in on the real data
// (docs/systems/balance.md). For `pnpm balance` and the slow tests, not for the game.
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import type { Played } from './play';
import type { ProfileName } from './player';

/** A run still going after so many steps is left. */
export const MOST_STEPS = 600 * STEPS_PER_SECOND;
/** Seconds from the start in which few should be hurt. */
const CALM = 20;

/** The bands of a player: a median lies between the two, a share is at least or at most so much. */
export interface Bands {
  /** Seconds. The design's 1–3 minutes are for people on the full pool (M3.A6): these play faster, on a small one. */
  readonly length: readonly [number, number];
  readonly mutations: readonly [number, number];
  readonly size: readonly [number, number];
  readonly won: number;
  readonly died: number;
  /** Not hurt in the first 20 seconds. */
  readonly calm: number;
}

/** Round what was measured with 200 seeds; fewer runs may stray out of them by chance. */
export const BANDS: Readonly<Record<ProfileName, Bands>> = {
  cautious: { length: [20, 35], mutations: [2, 4], size: [3, 4], won: 0.98, died: 0.01, calm: 0.93 },
  greedy: { length: [25, 45], mutations: [4, 5], size: [4, 5], won: 0.98, died: 0.02, calm: 0.8 },
  random: { length: [40, 65], mutations: [2, 4], size: [3, 4], won: 0.95, died: 0.05, calm: 0.6 },
};

export type Counts = Readonly<Record<string, number>>;

export interface Measured {
  readonly runs: number;
  /** Seconds at 5, 50 and 95 %. */
  readonly length: readonly [number, number, number];
  /** Medians. */
  readonly mutations: number;
  readonly size: number;
  /** Shares of the runs. */
  readonly won: number;
  readonly died: number;
  readonly calm: number;
  readonly killedBy: Counts;
  readonly synergies: Counts;
  /** By mutation: how often its card was shown and taken, how many runs had it and how many of those won. */
  readonly shown: Counts;
  readonly taken: Counts;
  readonly had: Counts;
  readonly wonWith: Counts;
}

/** The value under which this share of them lies. */
function at(share: number, values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] as number;
}

function count(values: readonly string[]): Counts {
  const counts: Record<string, number> = {};
  for (const v of values) counts[v] = (counts[v] ?? 0) + 1;
  return counts;
}

export function measure(runs: readonly Played[]): Measured {
  const share = (of: (r: Played) => boolean) => runs.filter(of).length / runs.length;
  const won = (r: Played) => r.summary.outcome === 'goal';
  const had = (some: readonly Played[]) => count(some.flatMap((r) => [...new Set(r.taken)]));
  const lengths = runs.map((r) => r.summary.steps / STEPS_PER_SECOND);
  return {
    runs: runs.length,
    length: [at(0.05, lengths), at(0.5, lengths), at(0.95, lengths)],
    mutations: at(
      0.5,
      runs.map((r) => r.taken.length),
    ),
    size: at(
      0.5,
      runs.map((r) => r.summary.sizeClass),
    ),
    won: share(won),
    died: share((r) => r.summary.outcome === 'died'),
    calm: share((r) => r.firstHurt === null || r.firstHurt >= CALM * STEPS_PER_SECOND),
    killedBy: count(runs.flatMap((r) => r.summary.killedBy ?? [])),
    synergies: count(runs.flatMap((r) => r.synergies)),
    shown: count(runs.flatMap((r) => r.offered)),
    taken: count(runs.flatMap((r) => r.taken)),
    had: had(runs),
    wonWith: had(runs.filter(won)),
  };
}

/** The bands that do not hold, by name; none when all is as it was measured. */
export function outside(m: Measured, bands: Bands): (keyof Bands)[] {
  const within = (value: number, [least, most]: readonly [number, number]) => value >= least && value <= most;
  const holds: Record<keyof Bands, boolean> = {
    length: within(m.length[1], bands.length),
    mutations: within(m.mutations, bands.mutations),
    size: within(m.size, bands.size),
    won: m.won >= bands.won,
    died: m.died <= bands.died,
    calm: m.calm >= bands.calm,
  };
  return (Object.keys(holds) as (keyof Bands)[]).filter((band) => !holds[band]);
}
