// The offer (docs/systems/creature.md#the-offer): which mutations a choice shows. Simple so far; families, the
// biome's weights, bias, synergies and pity come with M2.A3 (ADR 0022).
import type { Mutation } from '@eb/shared/schemas';
import { type Grown, isPlayed } from '../effects/stats';
import { CHOICES } from '../input';
import { stream, type World } from '../world';

/** How often a rarity comes, against the others. */
export const RARITY_WEIGHT: Readonly<Record<Mutation['rarity'], number>> = {
  common: 6,
  uncommon: 3,
  rare: 1,
};

/** The rank the creature has of a mutation; 0 is none. */
export function rankOf({ creature }: World, mutation: Mutation): number {
  return creature.mutations.find((g) => g.mutation === mutation)?.rank ?? 0;
}

/**
 * Up to `CHOICES` different mutations of the pool by rarity, each at the rank it would reach; fewer when no more
 * are below their highest rank. A run's first offer is of commons, when there are enough.
 */
export function drawOffer(world: World): Grown[] {
  let left = world.pool.filter((m) => isPlayed(m) && rankOf(world, m) < m.ranks.length);
  const commons = left.filter((m) => m.rarity === 'common');
  if (world.evolutions === 0 && commons.length >= CHOICES) left = commons;
  const rng = stream(world, 'offer');
  const offer: Grown[] = [];
  while (offer.length < CHOICES && left.length > 0) {
    const weights = left.map((m) => RARITY_WEIGHT[m.rarity]);
    const mutation = rng.weighted(left, weights);
    offer.push({ mutation, rank: rankOf(world, mutation) + 1 });
    left = left.filter((m) => m !== mutation);
  }
  return offer;
}
