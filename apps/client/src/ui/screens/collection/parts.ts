// What the collection works out for itself: where it is and one step back, the order of the species, which one the
// main screen shows, and what two of them have in common.
import { BODIES, MUTATIONS } from '@eb/game-data';
import type { Mutation, Species } from '@eb/shared/schemas';
import type { Profile } from '@eb/shared/schemas/profile';
import { type CreaturePortrait, creaturePortrait } from '../../../rendering/portrait/spec';

/** The list, one species, the list again to pick what to compare it with, the two side by side. */
export type View =
  | { at: 'list' }
  | { at: 'one'; id: string }
  | { at: 'pick'; id: string }
  | { at: 'two'; id: string; other: string };

/** One step back, or null when that leaves the collection. */
export function backFrom(view: View): View | null {
  if (view.at === 'list') return null;
  return view.at === 'one' ? { at: 'list' } : { at: 'one', id: view.id };
}

/** The favourite first, then the newest. */
export function orderOf({ species, favourite }: Pick<Profile, 'species' | 'favourite'>): Species[] {
  const newest = [...species].reverse();
  return [...newest.filter((s) => s.id === favourite), ...newest.filter((s) => s.id !== favourite)];
}

/** The species on the main screen: the favourite, else the newest, else none. */
export function shownOf(profile: Pick<Profile, 'species' | 'favourite'>): Species | null {
  return orderOf(profile)[0] ?? null;
}

export interface Grown {
  mutation: Mutation;
  rank: number;
}

/** Its mutations by content, in the order they grew. */
export function grownOf({ mutations }: Pick<Species, 'mutations'>): Grown[] {
  return mutations.flatMap(({ id, rank }) => {
    const mutation = MUTATIONS.find((m) => m.id === id);
    return mutation ? [{ mutation, rank }] : [];
  });
}

export function portraitOf(species: Species): CreaturePortrait {
  const body = BODIES.find((b) => b.id === species.body) ?? BODIES[0];
  return creaturePortrait({ asset: body?.asset ?? '' }, grownOf(species), species.sizeClass, {
    colour: species.colour,
  });
}

export interface Shared {
  mutation: Mutation;
  /** The rank each of the two has it at; 0: not at all. */
  ranks: readonly [number, number];
}

/** Every mutation either has: those of `a` in its order, then what only `b` grew. */
export function compare(a: Pick<Species, 'mutations'>, b: Pick<Species, 'mutations'>): Shared[] {
  const [left, right] = [grownOf(a), grownOf(b)];
  const rankIn = (list: Grown[], id: string) => list.find((g) => g.mutation.id === id)?.rank ?? 0;
  const only = right.filter((g) => rankIn(left, g.mutation.id) === 0);
  return [...left, ...only].map(({ mutation }) => ({
    mutation,
    ranks: [rankIn(left, mutation.id), rankIn(right, mutation.id)],
  }));
}
