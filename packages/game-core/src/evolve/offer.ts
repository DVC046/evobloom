// The offer (docs/systems/creature.md#the-offer, ADR 0022): which mutations a choice shows. Controlled, not dice:
// three different, never three of one family, weighed by rarity, the biome, the last food's bias and an open
// synergy, with a pity counter, all from the stream `offer`.
import {
  BIAS_WEIGHT,
  PITY_AFTER,
  RARITY_WEIGHT,
  SHALLOW_RANKS,
  SHARED_SOCKET,
  SYNERGY_WEIGHT,
} from '@eb/shared/rules/offer';
import type { Mutation } from '@eb/shared/schemas';
import { type Grown, isPlayed } from '../effects/stats';
import { CHOICES } from '../input';
import { completesSynergy } from '../synergy';
import { stream, type World } from '../world';

export { RARITY_WEIGHT };

/** The rank the creature has of a mutation; 0 is none. */
export function rankOf({ creature }: World, mutation: Mutation): number {
  return creature.mutations.find((g) => g.mutation === mutation)?.rank ?? 0;
}

/** An uncommon or a rare: what the pity counter waits for. */
export const isUncommon = (m: Mutation): boolean => m.rarity !== 'common';

/** Its part has no room: a socket other than the skin, holding the part of another mutation. */
function socketFull({ creature }: World, m: Mutation): boolean {
  const { socket } = m.part;
  return (
    socket !== SHARED_SOCKET &&
    creature.mutations.some((g) => g.mutation !== m && g.mutation.part.socket === socket)
  );
}

/** How much a mutation weighs in this world's next offer; 0 never comes. */
export function offerWeight(world: World, m: Mutation): number {
  const family = world.content.biome.familyWeights[m.family] ?? 1;
  const bias = world.bias === m.family ? BIAS_WEIGHT : 1;
  const synergy = completesSynergy(world, m) ? SYNERGY_WEIGHT : 1;
  return RARITY_WEIGHT[m.rarity] * family * bias * synergy;
}

/** The highest rank this run offers of a mutation. */
export const topRank = ({ deepRanks }: World, m: Mutation): number =>
  deepRanks ? m.ranks.length : Math.min(m.ranks.length, SHALLOW_RANKS);

/** What the next offer may show: of the pool, played, below its highest rank, with room for its part, weighed. */
export function candidates(world: World): Mutation[] {
  let left = world.pool.filter(
    (m) =>
      isPlayed(m) &&
      rankOf(world, m) < topRank(world, m) &&
      !socketFull(world, m) &&
      offerWeight(world, m) > 0,
  );
  // The run's first offer: among the start pool's commons, so a first choice is a clear one.
  const commons = left.filter((m) => m.rarity === 'common' && m.unlock === 'start');
  if (world.evolutions === 0 && commons.length >= CHOICES) left = commons;
  return left;
}

/**
 * Up to `CHOICES` different mutations, each at the rank it would reach. The last card is never of the one family
 * all the others are of; fewer cards when nothing else is left. When the pity counter is due, one card is an
 * uncommon or a rare (if one is left), at a place of its own draw. Drawn again, one is of what `shown` had not.
 */
export function drawOffer(world: World, shown: readonly Grown[] = []): Grown[] {
  let left = candidates(world);
  const weights = new Map(left.map((m) => [m, offerWeight(world, m)]));
  const rng = stream(world, 'offer');
  const take = (from: readonly Mutation[]): Mutation => {
    const m = rng.weighted(
      from,
      from.map((x) => weights.get(x) as number),
    );
    left = left.filter((x) => x !== m);
    return m;
  };

  const picked: Mutation[] = [];
  /** One of these is drawn first, unless none is left or a card is one already. */
  const ensure = (wanted: (m: Mutation) => boolean) => {
    const from = left.filter(wanted);
    if (from.length > 0 && !picked.some(wanted)) picked.push(take(from));
  };
  if (world.pity >= PITY_AFTER) ensure(isUncommon);
  if (shown.length > 0) ensure((m) => shown.every((g) => g.mutation !== m));
  const ensured = picked.length > 0;
  while (picked.length < CHOICES) {
    const [first] = picked;
    const one = picked.length === CHOICES - 1 && first && picked.every((m) => m.family === first.family);
    const from = one ? left.filter((m) => m.family !== first.family) : left;
    if (from.length === 0) break;
    picked.push(take(from));
  }
  // An ensured card was drawn first; it goes to a place of the stream's choosing, not always the first.
  if (ensured && picked.length > 1) {
    const at = rng.int(0, picked.length - 1);
    [picked[0], picked[at]] = [picked[at] as Mutation, picked[0] as Mutation];
  }
  return picked.map((mutation) => ({ mutation, rank: rankOf(world, mutation) + 1 }));
}

/** A card of an offer is taken: the pity counter counts on or starts over, and the food's bias is spent. */
export function noteOffer(world: World, offer: readonly Grown[]): void {
  world.pity = offer.some((g) => isUncommon(g.mutation)) ? 0 : world.pity + 1;
  world.bias = null;
}
