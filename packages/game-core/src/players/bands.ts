// What many runs of one scripted player come to, and the bands it stays in on the real data
// (docs/systems/balance.md). For `pnpm balance` and the slow tests, not for the game.
import { insightFor } from '@eb/shared/rules/insight';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import type { Played } from './play';
import type { ProfileName } from './player';

/** A run still going after so many steps is left. */
export const MOST_STEPS = 600 * STEPS_PER_SECOND;
/** Seconds from the start in which few should be hurt. */
const CALM = 20;

/** The bands of a player: a median lies between the two, a share is at least or at most so much. */
export interface Bands {
  /** Seconds: within the design's 1–3 minutes. People are slower than these players. */
  readonly length: readonly [number, number];
  readonly mutations: readonly [number, number];
  readonly size: readonly [number, number];
  readonly won: number;
  readonly died: number;
  /** Not hurt in the first 20 seconds. */
  readonly calm: number;
  /** Insight of a won run without new entries, the median (docs/game/09-progression.md#insight). */
  readonly insight: readonly [number, number];
  /** The same as a first run, everything it met new. */
  readonly firstInsight: readonly [number, number];
}

/** The design's, the same for every player. */
const INSIGHT_BANDS = { insight: [12, 18], firstInsight: [25, 40] } as const;

/** Round what was measured with 200 seeds; fewer runs may stray out of them by chance. */
export const BANDS: Readonly<Record<ProfileName, Bands>> = {
  cautious: {
    length: [78, 108],
    mutations: [4, 6],
    size: [3, 4],
    won: 0.98,
    died: 0.01,
    calm: 0.97,
    ...INSIGHT_BANDS,
  },
  greedy: {
    length: [60, 78],
    mutations: [5, 6],
    size: [4, 5],
    won: 0.98,
    died: 0.02,
    calm: 0.96,
    ...INSIGHT_BANDS,
  },
  random: {
    length: [92, 136],
    mutations: [4, 6],
    size: [3, 4],
    won: 0.95,
    died: 0.05,
    calm: 0.7,
    ...INSIGHT_BANDS,
  },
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
  /** Insight of the won runs at 5, 50 and 95 %, without new entries; zeros when none won. */
  readonly insight: readonly [number, number, number];
  readonly firstInsight: readonly [number, number, number];
  readonly killedBy: Counts;
  readonly synergies: Counts;
  /** By mutation: how often its card was shown and taken, how many runs had it and how many of those won. */
  readonly shown: Counts;
  readonly taken: Counts;
  readonly had: Counts;
  readonly wonWith: Counts;
  /** By synergy: how many runs turned it on and how many of those won. */
  readonly hadSynergy: Counts;
  readonly wonWithSynergy: Counts;
  /** Runs in which the objective's step of this index was the current one for a step or more. */
  readonly stepShown: Counts;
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

/** The Insight a run pays by itself: nothing it met is new. */
export function insightOf({ summary }: Played): number {
  return insightFor(summary, { discovered: summary.discoveries });
}

/** The Insight it pays when all it met is new: a first run. */
export function firstInsightOf({ summary }: Played): number {
  return insightFor(summary, { discovered: [] });
}

export function measure(runs: readonly Played[]): Measured {
  const share = (of: (r: Played) => boolean) => runs.filter(of).length / runs.length;
  const won = (r: Played) => r.summary.outcome === 'goal';
  const had = (some: readonly Played[]) => count(some.flatMap((r) => [...new Set(r.taken)]));
  const lengths = runs.map((r) => r.summary.steps / STEPS_PER_SECOND);
  const spread = (values: readonly number[]): readonly [number, number, number] =>
    values.length ? [at(0.05, values), at(0.5, values), at(0.95, values)] : [0, 0, 0];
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
    insight: spread(runs.filter(won).map(insightOf)),
    firstInsight: spread(runs.filter(won).map(firstInsightOf)),
    killedBy: count(runs.flatMap((r) => r.summary.killedBy ?? [])),
    synergies: count(runs.flatMap((r) => r.synergies)),
    shown: count(runs.flatMap((r) => r.offered)),
    taken: count(runs.flatMap((r) => r.taken)),
    had: had(runs),
    wonWith: had(runs.filter(won)),
    hadSynergy: count(runs.flatMap((r) => [...new Set(r.synergies)])),
    wonWithSynergy: count(runs.filter(won).flatMap((r) => [...new Set(r.synergies)])),
    stepShown: count(runs.flatMap((r) => r.stepsShown.map(String))),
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
    // Without a won run there is nothing to measure: `won` breaks already.
    insight: m.won === 0 || within(m.insight[1], bands.insight),
    firstInsight: m.won === 0 || within(m.firstInsight[1], bands.firstInsight),
  };
  return (Object.keys(holds) as (keyof Bands)[]).filter((band) => !holds[band]);
}

/** The targets of the balance pass (M5.A2): a synergy wins at most so many times the player's average. */
export const SYNERGY_EDGE = 1.5;
/** Each mutation's share of the cards a player that takes any card took. */
export const CHOICE_SHARE: readonly [number, number] = [0.1, 0.3];

/** By synergy, its runs' win rate over the player's: 1 wins as often as the rest. */
export function synergyEdges(m: Measured): Record<string, number> {
  const edges: Record<string, number> = {};
  for (const [id, had] of Object.entries(m.hadSynergy))
    edges[id] = m.won > 0 ? (m.wonWithSynergy[id] ?? 0) / had / m.won : 0;
  return edges;
}

/** By mutation, its share of every card taken. */
export function choiceShares(m: Measured, mutations: readonly string[]): Record<string, number> {
  const all = Object.values(m.taken).reduce((sum, n) => sum + n, 0);
  return Object.fromEntries(mutations.map((id) => [id, all > 0 ? (m.taken[id] ?? 0) / all : 0]));
}
