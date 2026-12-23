// The offer (docs/systems/creature.md#the-offer, ADR 0022): which mutations a choice shows. Controlled, not dice:
// three different, never three of one family, weighed by rarity, the biome, the last food's bias and an open
// synergy, with a pity counter, all from the stream `offer`.
import {
  BIAS_WEIGHT,
  PITY_AFTER,
  RARITY_WEIGHT,
  SHARED_SOCKET,
  SYNERGY_WEIGHT,
} from '@eb/shared/rules/offer';
import type { Mutation } from '@eb/shared/schemas';
import { type Grown, isPlayed } from '../effects/stats';
import { CHOICES } from '../input';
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

/** A need of a synergy is met by a mutation of that id or with that tag. */
const meets = (m: Mutation, need: string): boolean => m.id === need || m.tags.includes(need);

/** Would taking it complete a synergy of which the creature has some needs met, and not all? */
export function completesSynergy(world: World, m: Mutation): boolean {
  const had = world.creature.mutations.map((g) => g.mutation);
  const met = (need: string, with_: readonly Mutation[]) => with_.some((h) => meets(h, need));
  return world.content.synergies.some(({ needs }) => {
    const before = needs.filter((n) => met(n, had)).length;
    return before > 0 && before < needs.length && needs.every((n) => met(n, had) || meets(m, n));
  });
}

/** How much a mutation weighs in this world's next offer; 0 never comes. */
export function offerWeight(world: World, m: Mutation): number {
  const family = world.content.biome.familyWeights[m.family] ?? 1;
  const bias = world.bias === m.family ? BIAS_WEIGHT : 1;
  const synergy = completesSynergy(world, m) ? SYNERGY_WEIGHT : 1;
  return RARITY_WEIGHT[m.rarity] * family * bias * synergy;
}

/** What the next offer may show: of the pool, played, below its highest rank, with room for its part, weighed. */
export function candidates(world: World): Mutation[] {
  let left = world.pool.filter(
    (m) =>
      isPlayed(m) && rankOf(world, m) < m.ranks.length && !socketFull(world, m) && offerWeight(world, m) > 0,
  );
  // The run's first offer: among the start pool's commons, so a first choice is a clear one.
  const commons = left.filter((m) => m.rarity === 'common' && m.unlock === 'start');
  if (world.evolutions === 0 && commons.length >= CHOICES) left = commons;
  return left;
}

/**
 * Up to `CHOICES` different mutations, each at the rank it would reach. The last card is never of the one family
 * all the others are of; fewer cards when nothing else is left. When the pity counter is due, one card is an
 * uncommon or a rare (if one is left), at a place of its own draw.
 */
export function drawOffer(world: World): Grown[] {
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
  const pity = world.pity >= PITY_AFTER ? left.filter(isUncommon) : [];
  if (pity.length > 0) picked.push(take(pity));
  while (picked.length < CHOICES) {
    const [first] = picked;
    const one = picked.length === CHOICES - 1 && first && picked.every((m) => m.family === first.family);
    const from = one ? left.filter((m) => m.family !== first.family) : left;
    if (from.length === 0) break;
    picked.push(take(from));
  }
  // The pity card was drawn first; it goes to a place of the stream's choosing, not always the first.
  if (pity.length > 0 && picked.length > 1) {
    const at = rng.int(0, picked.length - 1);
    [picked[0], picked[at]] = [picked[at] as Mutation, picked[0] as Mutation];
  }
  return picked.map((mutation) => ({ mutation, rank: rankOf(world, mutation) + 1 }));
}

/** An offer was shown: the pity counter counts on or starts over, and the food's bias is spent. */
export function noteOffer(world: World, offer: readonly Grown[]): void {
  world.pity = offer.some((g) => isUncommon(g.mutation)) ? 0 : world.pity + 1;
  world.bias = null;
}
