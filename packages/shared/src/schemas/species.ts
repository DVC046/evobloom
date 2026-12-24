// A recorded species (docs/game/08-discovery.md#species): the creature of a successful run. The profile keeps them from
// card M4.D1 on.
import { z } from 'zod';
import { ContentId } from './common';
import { MAX_SIZE_CLASS } from './content';

/** The longest name, the player's own included; the longest made one with its numeral fits. */
export const MAX_SPECIES_NAME = 40;

export const Species = z.object({
  /** Its own in the profile, and never changed: a species is renamed, not replaced. */
  id: ContentId,
  name: z.string().trim().min(1).max(MAX_SPECIES_NAME),
  body: ContentId,
  /** In the order they grew, the starting adaptation first. */
  mutations: z.array(z.object({ id: ContentId, rank: z.int().min(1).max(3) })),
  sizeClass: z.int().min(0).max(MAX_SIZE_CLASS),
  /** The creature's colour, by its id (docs/game/compendium/creature.md). */
  colour: ContentId,
  seed: z.int().nonnegative(),
  /** The day of the run, `YYYY-MM-DD`. */
  date: z.iso.date(),
});
export type Species = z.infer<typeof Species>;
