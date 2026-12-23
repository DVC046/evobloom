// The creature's derived numbers (docs/systems/creature.md#stats): its body at its size class, changed by the
// effects of its mutations. Computed when one of them changes, never every step.
import type { Body, Effect, Mutation, Stat } from '@eb/shared/schemas';
import type { Creature } from '../creature/creature';

/** A mutation the creature has, at a rank from 1. */
export interface Grown {
  readonly mutation: Mutation;
  readonly rank: number;
}

export type EffectOf<K extends Effect['kind']> = Extract<Effect, { kind: K }>;

/** The effects some system plays so far. The offer leaves out a mutation with any other: it would do nothing. */
const PLAYED: ReadonlySet<Effect['kind']> = new Set([
  'stat',
  'burst_on_turn',
  'magnet',
  'regen',
  'pulse',
  'camouflage',
]);

export function isPlayed({ ranks }: Mutation): boolean {
  return ranks.every((effects) => effects.every((e) => PLAYED.has(e.kind)));
}

/** What a mutation does at its rank: a rank replaces the one before it. */
export function effectsOf({ mutation, rank }: Grown): readonly Effect[] {
  const effects = mutation.ranks[rank - 1];
  if (!effects) throw new RangeError(`the mutation "${mutation.id}" has no rank ${rank}`);
  return effects;
}

/** Sets every number that follows from the body, the size class and the mutations. */
export function derive(c: Creature, body: Body): void {
  const effects = c.mutations.flatMap(effectsOf);
  /** All that is added first, then all that multiplies: the order of the mutations does not matter. */
  const stat = (name: Stat, base: number): number => {
    let sum = base;
    let product = 1;
    for (const e of effects) {
      if (e.kind !== 'stat' || e.stat !== name) continue;
      sum += e.add;
      product *= e.mul;
    }
    return Math.max(0, sum * product);
  };
  const speed = body.speed * (body.speedBySize[c.sizeClass - body.sizeClass] as number);
  c.speed = stat('speed', speed);
  c.accel = stat('accel', speed / body.accel);
  c.maxHealth = stat('max_health', body.health);
  c.feedRadius = stat('feed_radius', body.feedRadius);
  c.noticedAt = stat('detection', body.detection);
  c.growth = stat('growth', 1);
  c.armor = stat('armor', 0);

  c.burst = null;
  c.magnet = null;
  c.regen = null;
  c.pulse = null;
  c.camouflage = null;
  for (const grown of c.mutations)
    for (const e of effectsOf(grown)) {
      if (e.kind === 'burst_on_turn') c.burst = e;
      else if (e.kind === 'magnet') c.magnet = e;
      else if (e.kind === 'regen') c.regen = e;
      else if (e.kind === 'pulse') c.pulse = { ...e, id: grown.mutation.id };
      else if (e.kind === 'camouflage') c.camouflage = e;
    }
  // As when it swims, until the next step's effects say whether it is still or seen feeding.
  c.detection = c.noticedAt * (c.camouflage?.detection ?? 1);
}
