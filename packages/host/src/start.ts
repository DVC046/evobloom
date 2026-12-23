// What a run starts from (docs/systems/host.md#a-run-starts-from-the-profile, ADR 0021): the body, the mutations
// researched on top of the first ones, the starting adaptation. Research widens the choice, never the creature's
// numbers, so a fresh profile and an old one start a run of equal strength.
import type { Mutation, Profile } from '@eb/shared/schemas';

/** The shape of game-core's `RunStart`, which the host does not import: the client hands this to `createWorld`. */
export interface ProfileStart {
  /** Left out: the content's first body. */
  readonly body?: string;
  /** Researched mutation ids, in the content's order. */
  readonly unlocked: readonly string[];
  /** Left out: the run begins bare. */
  readonly adaptation?: string;
}

export interface StartOptions {
  /** Every `research` mutation, as if all were researched: `?unlock=all` in development. */
  readonly unlockAll?: boolean;
}

/**
 * The run's start from the profile. The profile keeps no research before M4.D1, so it unlocks nothing yet
 * and starts no adaptation; `unlockAll` unlocks every mutation the content keeps for research.
 */
export function runStartOf(
  _profile: Profile,
  mutations: readonly Pick<Mutation, 'id' | 'unlock'>[],
  options: StartOptions = {},
): ProfileStart {
  const unlocked = options.unlockAll ? mutations.filter((m) => m.unlock === 'research').map((m) => m.id) : [];
  return { unlocked };
}
