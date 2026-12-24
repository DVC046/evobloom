// What a run starts from (docs/systems/host.md#a-run-starts-from-the-profile, ADR 0021): the body, the mutations
// researched on top of the first ones, the starting adaptation. Research widens the choice, never the creature's
// numbers, so a fresh profile and an old one start a run of equal strength.
import type { Mutation, Profile, Research } from '@eb/shared/schemas';

/** The shape of game-core's `RunStart`, which the host does not import: the client hands this to `createWorld`. */
export interface ProfileStart {
  /** Left out: the content's first body. */
  readonly body?: string;
  /** Researched mutation ids, in the content's order. */
  readonly unlocked: readonly string[];
  /** Left out: the run begins bare. */
  readonly adaptation?: string;
  /** Offers the run may draw again (Second Look). */
  readonly rerolls: number;
  /** Rank III may be offered (Deep Ranks). */
  readonly deepRanks: boolean;
}

export interface StartContent {
  readonly mutations: readonly Pick<Mutation, 'id' | 'unlock' | 'rarity'>[];
  readonly research: readonly Pick<Research, 'id' | 'unlocks'>[];
}

export interface StartOptions {
  /** Every `research` mutation, a reroll and deep ranks, as if all were researched: `?unlock=all` in development. */
  readonly unlockAll?: boolean;
}

/** The run's start from the profile. `unlockAll` gives all but the adaptation, which stays the player's choice. */
export function runStartOf(
  profile: Profile,
  { mutations, research }: StartContent,
  options: StartOptions = {},
): ProfileStart {
  const all = options.unlockAll === true;
  const open = research.filter((r) => profile.research.includes(r.id)).map((r) => r.unlocks);
  const opened = new Set(open.flatMap((u) => (u.kind === 'mutation' ? u.mutation : [])));
  const unlocked = mutations
    .filter((m) => m.unlock === 'research' && (all || opened.has(m.id)))
    .map((m) => m.id);
  const rerolls = open.reduce((sum, u) => sum + (u.kind === 'reroll' ? u.perRun : 0), 0);

  const chosen = mutations.find((m) => m.id === profile.adaptation);
  const adapts =
    chosen !== undefined &&
    (chosen.unlock === 'start' || unlocked.includes(chosen.id)) &&
    open.some((u) => u.kind === 'starting_adaptation' && u.rarity === chosen.rarity);
  return {
    unlocked,
    ...(adapts ? { adaptation: chosen.id } : {}),
    rerolls: all ? Math.max(1, rerolls) : rerolls,
    deepRanks: all || open.some((u) => u.kind === 'deep_ranks'),
  };
}
