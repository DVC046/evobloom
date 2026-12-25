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

/** What the bought nodes open, and the `research` mutations unlocked, in the content's order. */
function openedBy(
  profile: Pick<Profile, 'research'>,
  { mutations, research }: StartContent,
  { unlockAll = false }: StartOptions,
) {
  const open = research.filter((r) => profile.research.includes(r.id)).map((r) => r.unlocks);
  const opened = new Set(open.flatMap((u) => (u.kind === 'mutation' ? u.mutation : [])));
  const unlocked = mutations
    .filter((m) => m.unlock === 'research' && (unlockAll || opened.has(m.id)))
    .map((m) => m.id);
  return { open, unlocked };
}

/** The mutations a run may start with, in the content's order: in the pool, and of a rarity the research allows. */
export function adaptationsOf(
  profile: Pick<Profile, 'research'>,
  content: StartContent,
  options: StartOptions = {},
): string[] {
  const { open, unlocked } = openedBy(profile, content, options);
  return content.mutations
    .filter((m) => m.unlock === 'start' || unlocked.includes(m.id))
    .filter((m) => open.some((u) => u.kind === 'starting_adaptation' && u.rarity === m.rarity))
    .map((m) => m.id);
}

/** The run's start from the profile. `unlockAll` gives all but the adaptation, which stays the player's choice. */
export function runStartOf(
  profile: Profile,
  content: StartContent,
  options: StartOptions = {},
): ProfileStart {
  const all = options.unlockAll === true;
  const { open, unlocked } = openedBy(profile, content, options);
  const rerolls = open.reduce((sum, u) => sum + (u.kind === 'reroll' ? u.perRun : 0), 0);

  const { adaptation } = profile;
  const adapts = adaptation !== null && adaptationsOf(profile, content, options).includes(adaptation);
  return {
    unlocked,
    ...(adapts ? { adaptation } : {}),
    rerolls: all ? Math.max(1, rerolls) : rerolls,
    deepRanks: all || open.some((u) => u.kind === 'deep_ranks'),
  };
}

/**
 * A profile's first run is gentle (game-core's `RunStart.gentle`, on the chosen `GENTLE_SEED`): no run counted yet.
 * The client asks it apart from `runStartOf`, since a page that names its own seed plays as it says.
 */
export function isFirstRun(profile: Pick<Profile, 'counted'>): boolean {
  return profile.counted.length === 0;
}
