// The offer's numbers (docs/game/04-mutations.md#the-offer, ADR 0022). The biome's family weights are data; these are
// the rules every biome shares. Changing one changes runs: raise the rules version with it.
import type { Rarity, Socket } from '../schemas/content';

/** How often a rarity comes, against the others. */
export const RARITY_WEIGHT: Readonly<Record<Exclude<Rarity, 'ancient'>, number>> = {
  common: 6,
  uncommon: 3,
  rare: 1,
};

/** A family the creature last fed towards (`bias` of a food) weighs this much more in the next offer. */
export const BIAS_WEIGHT = 2;

/** A mutation that would complete a synergy the creature half has weighs this much more. */
export const SYNERGY_WEIGHT = 2;

/** Offers in a row without an uncommon or rare; the next one has one, when one is left. */
export const PITY_AFTER = 4;

/** The highest rank an offer gives until Deep Ranks is researched (docs/game/09-progression.md). */
export const SHALLOW_RANKS = 2;

/** The socket that holds several parts (overlays); every other holds one (ADR 0015). */
export const SHARED_SOCKET: Socket = 'skin';
