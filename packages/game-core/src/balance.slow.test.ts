// The balance as scripted players find it (docs/systems/balance.md): bands round what was measured on the real
// data. A band that breaks is a question, not a bug: was the change meant to do this? Then measure again and move it.
import { MUTATIONS } from '@eb/game-data';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { expect, it } from 'vitest';
import { type Played, playRun } from './players/play';
import { createPlayer, PROFILES, type ProfileName } from './players/player';
import { CONTENT, MAP } from './players/real';
import { createWorld } from './world';

const { console } = globalThis as unknown as { console: { log(line: string): void } };

const SEEDS = 200;
const TIMEOUT = 600_000;
const unlocked = MUTATIONS.map((m) => m.id);
const seconds = (steps: number) => steps / STEPS_PER_SECOND;

/** The value under which this share of them lies. */
function at(share: number, values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] as number;
}

function tally(values: readonly (string | number | null)[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const v of values) counts[String(v)] = (counts[String(v)] ?? 0) + 1;
  return counts;
}

/** The bands of a player: the median of each lies between the two, and the shares are at least or at most so much. */
interface Bands {
  /** Seconds. The design's 1–3 minutes are for people on the full pool (M3.A6): these play faster, on a small one. */
  readonly length: readonly [number, number];
  readonly mutations: readonly [number, number];
  readonly size: readonly [number, number];
  readonly won: number;
  readonly died: number;
  /** Not hurt in the first 20 seconds. */
  readonly calm: number;
}

const BANDS: Readonly<Record<ProfileName, Bands>> = {
  cautious: { length: [20, 35], mutations: [2, 4], size: [3, 4], won: 0.98, died: 0.01, calm: 0.93 },
  greedy: { length: [25, 45], mutations: [4, 5], size: [4, 5], won: 0.98, died: 0.02, calm: 0.8 },
  random: { length: [40, 65], mutations: [2, 4], size: [3, 4], won: 0.95, died: 0.05, calm: 0.6 },
};

it.each(Object.keys(PROFILES) as ProfileName[])(
  'a %s player stays in its bands, all six unlocked',
  (name) => {
    const runs: Played[] = Array.from({ length: SEEDS }, (_, i) =>
      playRun(createWorld({ map: MAP, content: CONTENT, seed: i + 1, start: { unlocked } }), {
        player: createPlayer(PROFILES[name], i + 1),
        most: 600 * STEPS_PER_SECOND,
      }),
    );
    const share = (of: (r: Played) => boolean) => runs.filter(of).length / runs.length;
    const lengths = runs.map((r) => seconds(r.summary.steps));
    const mutations = runs.map((r) => r.taken.length);
    const sizes = runs.map((r) => r.summary.sizeClass);
    const calm = share((r) => r.firstHurt === null || seconds(r.firstHurt) >= 20);
    const shown = tally(runs.flatMap((r) => r.offered));
    const taken = tally(runs.flatMap((r) => r.taken));
    console.log(
      `${name}: ${JSON.stringify(tally(runs.map((r) => r.summary.outcome)))}, seconds at 5/50/95 % ` +
        `${[0.05, 0.5, 0.95].map((s) => at(s, lengths).toFixed(0)).join('/')}, killed by ` +
        `${JSON.stringify(tally(runs.map((r) => r.summary.killedBy)))}, sizes ${JSON.stringify(tally(sizes))}, mutations ` +
        `${JSON.stringify(tally(mutations))}, unhurt for 20 s ${(calm * 100).toFixed(1)} %, taken of shown ` +
        `${unlocked.map((id) => `${id} ${taken[id] ?? 0}/${shown[id] ?? 0}`).join(', ')}, synergies ` +
        JSON.stringify(tally(runs.flatMap((r) => r.synergies))),
    );
    const bands = BANDS[name];
    for (const [values, [least, most]] of [
      [lengths, bands.length],
      [mutations, bands.mutations],
      [sizes, bands.size],
    ] as const) {
      expect(at(0.5, values)).toBeGreaterThanOrEqual(least);
      expect(at(0.5, values)).toBeLessThanOrEqual(most);
    }
    expect(share((r) => r.summary.outcome === 'goal')).toBeGreaterThanOrEqual(bands.won);
    expect(share((r) => r.summary.outcome === 'died')).toBeLessThanOrEqual(bands.died);
    expect(calm).toBeGreaterThanOrEqual(bands.calm);
    // No choice is a formality: whatever is unlocked gets shown.
    for (const id of unlocked) expect(shown[id] ?? 0).toBeGreaterThan(0);
  },
  TIMEOUT,
);
