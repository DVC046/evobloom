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
  'regen_sooner',
  'burst_charge',
  'feed_unseen',
  'pulse_on_food',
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

/** Sets every number that follows from the body, the size class, the mutations and their synergies. */
export function derive(c: Creature, body: Body): void {
  const sources = [
    ...c.mutations.map((g) => ({ id: g.mutation.id, effects: effectsOf(g) })),
    ...c.synergies.map((s) => ({ id: s.id, effects: s.adds })),
  ];
  const effects = sources.flatMap((s) => s.effects);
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
  c.burstCharge = null;
  c.pulseFood = null;
  for (const { id, effects } of sources)
    for (const e of effects) {
      if (e.kind === 'burst_on_turn') c.burst = e;
      else if (e.kind === 'magnet') c.magnet = e;
      else if (e.kind === 'regen') c.regen = e;
      else if (e.kind === 'pulse') c.pulse = { ...e, id };
      else if (e.kind === 'camouflage') c.camouflage = e;
      else if (e.kind === 'burst_charge') c.burstCharge = { ...e, id };
      else if (e.kind === 'pulse_on_food') c.pulseFood = e.food;
    }
  // These change an effect above, whatever the order they came in.
  for (const e of effects) {
    if (e.kind === 'regen_sooner' && c.regen)
      c.regen = { ...c.regen, after: Math.round(c.regen.after * e.share) };
    else if (e.kind === 'feed_unseen' && c.camouflage) c.camouflage = { ...c.camouflage, revealOnFeed: 0 };
  }
  // As when it swims, until the next step's effects say whether it is still or seen feeding.
  c.detection = c.noticedAt * (c.camouflage?.detection ?? 1);
}
