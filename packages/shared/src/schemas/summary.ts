// What a run comes to (docs/systems/simulation.md#the-summary): game-core's `RunTally` writes it, the host's
// `finishRun` takes it (docs/systems/host.md). One type for both, here, since neither imports the other.
import { z } from 'zod';
import { ContentId } from './common';

/** Why a run ended: the objective is done, the creature dissolved, or the player gave up. */
export const EndReason = z.enum(['goal', 'died', 'quit']);
export type EndReason = z.infer<typeof EndReason>;

/** What can be discovered in a run (docs/game/08-discovery.md#what-can-be-discovered), as the `discovered` event says; species are the host's. */
export const DiscoveryKind = z.enum(['organism', 'mutation', 'synergy', 'event', 'resource']);
export type DiscoveryKind = z.infer<typeof DiscoveryKind>;

const count = z.int().nonnegative();

/** What it ate of one kind: `count` eaten up whole (0 when it only took bites), `biomass` single bites included. */
export const Meal = z.object({ id: ContentId, count, biomass: z.number().nonnegative() }).strict();
export type Meal = z.infer<typeof Meal>;

/** What one kind did to it. */
export const Harm = z.object({ id: ContentId, hits: count, damage: z.number().nonnegative() }).strict();
export type Harm = z.infer<typeof Harm>;

/** Plain data: equal runs give equal summaries, and JSON keeps them. */
export const RunSummary = z
  .object({
    seed: z.int().min(0).max(0xffffffff),
    /** game-core's `RULES_VERSION`. */
    rules: count,
    body: ContentId,
    /** Null while the run goes on. */
    outcome: EndReason.nullable(),
    /** How long it took, in steps; time spent on a choice is none. */
    steps: count,
    sizeClass: count,
    energy: z.number().nonnegative(),
    biomass: z.number().nonnegative(),
    /** Cards taken in the run, a further rank included; the starting adaptation is none (rules/insight.ts). */
    choices: count,
    /** In the order they grew, the starting adaptation first. */
    mutations: z.array(z.object({ id: ContentId, rank: count }).strict()),
    /** Steps of the objective done, of how many. */
    objective: z.object({ done: count, of: count }).strict(),
    /** In the order it first ate each. */
    eaten: z.array(Meal),
    /** In the order each first hurt it. */
    hurtBy: z.array(Harm),
    /** The content id of what killed it, or null. */
    killedBy: ContentId.nullable(),
    /**
     * The content ids of all the run met, in the order it met them (game-core's discover.ts), as the archive keeps
     * them; new to the run, perhaps not to the archive (the host tells).
     */
    discoveries: z.array(ContentId),
  })
  .strict();
export type RunSummary = z.infer<typeof RunSummary>;
