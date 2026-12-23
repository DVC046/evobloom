// Evolution (docs/systems/creature.md#evolution): energy crosses a threshold, the run waits, a card is taken.
import { derive, type Grown } from '../effects/stats';
import { emit } from '../events';
import { newlyOn } from '../synergy';
import type { World } from '../world';
import { drawOffer, noteOffer } from './offer';

/** Evolution's line in the step: at the body's next threshold it opens an offer. One at a time. */
export function evolve(world: World): void {
  const { creature: c, body } = world;
  const at = body.evolveAt[world.evolutions];
  if (at === undefined || c.energy < at || world.ended !== null) return;
  const offer = drawOffer(world);
  world.evolutions += 1;
  // Nothing left to grow: the threshold passes.
  if (offer.length === 0) return;
  noteOffer(world, offer);
  world.offer = offer;
  const cards = offer.map(({ mutation, rank }) => ({ id: mutation.id, rank }));
  emit(world, { type: 'evolution_ready', x: c.x, y: c.y, evolution: world.evolutions, cards });
}

/** The creature gains a mutation, or a higher rank of one it has. A higher health limit fills with health. */
export function mutate(world: World, grown: Grown): void {
  const { creature: c, body } = world;
  const at = c.mutations.findIndex((g) => g.mutation === grown.mutation);
  if (at < 0) c.mutations.push(grown);
  else c.mutations[at] = grown;
  const on = newlyOn(world);
  c.synergies.push(...on);
  const before = c.maxHealth;
  derive(c, body);
  c.health = Math.min(c.maxHealth, c.health + Math.max(0, c.maxHealth - before));
  emit(world, { type: 'mutated', x: c.x, y: c.y, id: grown.mutation.id, rank: grown.rank });
  for (const { id } of on) emit(world, { type: 'synergy_on', x: c.x, y: c.y, id });
}

/** Takes a card of the open offer; false when there is no such card, and the offer stays. */
export function takeCard(world: World, choose: number | undefined): boolean {
  const card = choose === undefined ? undefined : world.offer?.[choose];
  if (!card) return false;
  world.offer = null;
  mutate(world, card);
  return true;
}
