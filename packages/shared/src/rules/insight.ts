// The Insight a run pays (docs/game/09-progression.md#insight, ADR 0021): one rule for the host, the results screen and
// `pnpm balance`. What the nodes cost is data (packages/game-data/data/research).
import type { Archive } from '../schemas/profile';

export const INSIGHT = {
  /** Evolution energy gathered for 1 Insight; a rest pays nothing. */
  energyPer: 30,
  /** For each mutation chosen in the run, a further rank included. */
  choice: 1,
  /** For the objective completed. */
  objective: 5,
  /** For each entry the archive did not have. */
  entry: 2,
  /** What a failed run keeps of the rest, rounded up; its new entries pay in full. */
  failedShare: 0.5,
} as const;

/** What the rule reads of a run's summary. */
export interface PaidRun {
  /** `goal` is a success; every other end, giving up included, is a failed run. */
  readonly outcome: 'goal' | 'died' | 'quit' | null;
  readonly energy: number;
  /** Cards taken in the run. The starting adaptation is none: it was chosen before. */
  readonly choices: number;
  /** The content ids it met; repeats count once. */
  readonly discoveries: readonly string[];
}

/** The ids of this run the archive does not have yet, in the order they were met. */
export function newEntries(run: Pick<PaidRun, 'discoveries'>, archive: Archive): string[] {
  const known = new Set(archive.discovered);
  return [...new Set(run.discoveries)].filter((id) => !known.has(id));
}

/** The Insight a run adds, against the archive as it was before the run. */
export function insightFor(run: PaidRun, archive: Archive): number {
  const won = run.outcome === 'goal';
  const played =
    Math.floor(run.energy / INSIGHT.energyPer) + run.choices * INSIGHT.choice + (won ? INSIGHT.objective : 0);
  const kept = won ? played : Math.ceil(played * INSIGHT.failedShare);
  return kept + newEntries(run, archive).length * INSIGHT.entry;
}
