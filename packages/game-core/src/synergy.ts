// Synergies (docs/systems/creature.md#synergies): what mutations do together. They turn on when a mutation is taken
// and stay on.
import type { Mutation, Synergy } from '@eb/shared/schemas';
import type { World } from './world';

/** A need names a mutation or a tag. */
const fits = (m: Mutation, need: string): boolean => m.id === need || m.tags.includes(need);

/** Is every need met, each by another of these mutations? */
export function meets(needs: readonly string[], mutations: readonly Mutation[]): boolean {
  const [need, ...rest] = needs;
  if (!need) return true;
  return mutations.some(
    (m) =>
      fits(m, need) &&
      meets(
        rest,
        mutations.filter((other) => other !== m),
      ),
  );
}

/** The synergies not on yet whose needs the creature meets, with one mutation more if given; in the content's order. */
export function newlyOn({ creature: c, content }: World, more?: Mutation): Synergy[] {
  const has = c.mutations.map((g) => g.mutation);
  if (more && !has.includes(more)) has.push(more);
  return content.synergies.filter((s) => !c.synergies.includes(s) && meets(s.needs, has));
}

/** Would taking this mutation turn a synergy on? What the offer leans towards. */
export function completesSynergy(world: World, mutation: Mutation): boolean {
  return newlyOn(world, mutation).length > 0;
}
