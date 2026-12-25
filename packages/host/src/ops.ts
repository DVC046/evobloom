// The ops as pure changes of the profile (docs/systems/host.md#the-ops): each gives the new profile, or why not. All
// may run twice on the same profile and count once, so that a host can make them again over another tab's save.
import { hashString } from '@eb/shared';
import { insightFor, newEntries } from '@eb/shared/rules/insight';
import { speciesOf, uniqueName } from '@eb/shared/rules/species';
import type { Mutation, Research, RunSummary, Species } from '@eb/shared/schemas';
import type { Profile } from '@eb/shared/schemas/profile';
import { MAX_SPECIES_NAME } from '@eb/shared/schemas/species';

/**
 * Why an op changed nothing:
 * - `running`: the run has not ended · `counted`: it was counted before
 * - `researched`: the node is bought already · `insight`: it costs more than there is
 * - `unknown`: no such species · `name`: a name must have a letter
 * - `not_a_profile`, `tampered`, `corrupt`, `newer`: the file to import (transfer.ts)
 */
export type Refusal =
  | 'running'
  | 'counted'
  | 'researched'
  | 'insight'
  | 'unknown'
  | 'name'
  | 'not_a_profile'
  | 'tampered'
  | 'corrupt'
  | 'newer';

export type Op = (profile: Profile) => Profile | Refusal;

/** What a run adds to the profile. */
export interface Gains {
  /** The content ids the archive did not have, in the order they were met. */
  readonly entries: readonly string[];
  readonly insight: number;
  /** Of a run that succeeded. */
  readonly species: Species | null;
}

export const NO_GAINS: Gains = { entries: [], insight: 0, species: null };

export interface Recorded {
  /** The content's mutations, for the species' name. */
  readonly mutations: readonly Pick<Mutation, 'id' | 'nameRoot'>[];
  /** The player's day, `YYYY-MM-DD`. */
  readonly date: string;
}

/** So many runs are remembered as counted: a run comes twice at once or never. */
const REMEMBERED = 20;

/** The seed and the step alone would refuse an honest run: a page that names its seed starts every visit at it. */
const markOf = (run: RunSummary) =>
  `${run.seed}:${run.steps}:${hashString(JSON.stringify(run)).toString(16)}`;

/** `tell` hears the gains each time the op is made. */
export function finishRun(run: RunSummary, recorded: Recorded, tell: (gains: Gains) => void): Op {
  const mark = markOf(run);
  return (profile) => {
    if (run.outcome === null) return 'running';
    if (profile.counted.includes(mark)) return 'counted';
    const { archive, insight, species: known } = profile;
    const gains: Gains = {
      entries: newEntries(run, archive),
      insight: insightFor(run, archive),
      species: speciesOf(run, { ...recorded, known }),
    };
    tell(gains);
    return {
      ...profile,
      archive: { ...archive, discovered: [...archive.discovered, ...gains.entries] },
      insight: insight + gains.insight,
      species: gains.species ? [...known, gains.species] : known,
      counted: [...profile.counted, mark].slice(-REMEMBERED),
    };
  };
}

export function research({ id, cost }: Pick<Research, 'id' | 'cost'>): Op {
  return (profile) => {
    if (profile.research.includes(id)) return 'researched';
    if (profile.insight < cost) return 'insight';
    return { ...profile, insight: profile.insight - cost, research: [...profile.research, id] };
  };
}

/** A name another species has gets a numeral. */
export function renameSpecies(id: string, typed: string): Op {
  const name = typed.replace(/\s+/g, ' ').trim().slice(0, MAX_SPECIES_NAME).trimEnd();
  return (profile) => {
    if (!profile.species.some((s) => s.id === id)) return 'unknown';
    if (name === '') return 'name';
    const others = profile.species.filter((s) => s.id !== id).map((s) => s.name);
    const free = uniqueName(name, others);
    return { ...profile, species: profile.species.map((s) => (s.id === id ? { ...s, name: free } : s)) };
  };
}

/** Null: none is the favourite. */
export function favourite(id: string | null): Op {
  return (profile) =>
    id === null || profile.species.some((s) => s.id === id) ? { ...profile, favourite: id } : 'unknown';
}

/** Null starts bare. Whether a run may start with it, `runStartOf` says. */
export function chooseAdaptation(mutation: string | null): Op {
  return (profile) => ({ ...profile, adaptation: mutation });
}

/** The lessons a run taught or the player skipped (game-core's `Teaching.learned`): kept, so none comes back. */
export function learnLessons(ids: readonly string[]): Op {
  return (profile) => {
    const fresh = ids.filter((id, i) => !profile.lessons.includes(id) && ids.indexOf(id) === i);
    return fresh.length === 0 ? profile : { ...profile, lessons: [...profile.lessons, ...fresh] };
  };
}
