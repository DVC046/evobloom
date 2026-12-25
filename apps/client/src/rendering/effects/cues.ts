// From the simulation's events to the effects they start, by kind only: no content id is read here.
import { PLAYER, type SimEvent, UNTOUCHED, type World } from '@eb/game-core';
import { type DiscoveryKind, STEPS_PER_SECOND } from '@eb/shared/schemas';
import { FAMILY, SCENE } from '../palette';
import { WAKE_FADE } from './mutations';
import type { Cue, EffectId, WarningOf } from './show';
import { PATTERN } from './sprites';

/** An event's tint and its mark by its effect kind (docs/game/compendium/effects.md#events): green, cold blue, yellow. */
const EVENT_LOOK: Record<string, { color: number; pattern: number }> = {
  bloom: { color: SCENE.algae, pattern: PATTERN.dots },
  migration: { color: FAMILY.mobility, pattern: PATTERN.stripes },
  surge: { color: SCENE.energy, pattern: PATTERN.waves },
};
/** The tint covers the water this far round the event's place, in u. */
const EVENT_RADIUS = 8;

/**
 * The radius of a rare find, or null for one that is not (docs/game/compendium/effects.md#rare-discovery-fx_discovery):
 * a rare or ancient organism, food that is a discovery, a hidden synergy (at the creature). Everything else the run
 * meets has its own effect already: a meal, a mutation, a synergy, an event.
 */
export function rareFind(kind: DiscoveryKind, id: string, content: World['content']): number | null {
  switch (kind) {
    case 'organism': {
      const o = content.organisms.get(id);
      return o && (o.rarity === 'rare' || o.rarity === 'ancient') ? o.radius : null;
    }
    case 'resource': {
      const r = content.resources.get(id);
      return r?.discovery ? r.radius : null;
    }
    case 'synergy':
      return content.synergies.find((s) => s.id === id)?.hidden ? 0.5 : null;
    default:
      return null;
  }
}

/** The effect an event of this world starts, or null. */
export function cueOf(e: SimEvent, world: World): [EffectId, Cue] | null {
  const { creature, organisms, content } = world;
  const at = { x: e.x, z: e.y };
  const radiusOf = (who: number) => (who === PLAYER ? creature.radius : (organisms[who]?.radius ?? 0));
  const familyOf = (id: string | undefined) => {
    const family = id === undefined ? undefined : content.mutations.get(id)?.family;
    return family ? FAMILY[family] : null;
  };
  switch (e.type) {
    case 'eaten':
      if (e.by !== PLAYER) return null;
      return [creature.magnet ? 'fx_absorb' : 'fx_feed', at];
    case 'fed':
      return [creature.magnet ? 'fx_absorb' : 'fx_feed', at];
    case 'energy_collected':
      return ['fx_energy', at];
    case 'grew':
      return ['fx_grow', { ...at, radius: creature.radius }];
    case 'mutated': {
      const color = familyOf(e.id);
      return color === null ? null : ['fx_mutation', { ...at, color }];
    }
    case 'synergy_on': {
      const needs = content.synergies.find((s) => s.id === e.id)?.needs ?? [];
      const color = familyOf(needs[0]);
      if (color === null) return null;
      return ['fx_synergy', { ...at, color, tint: familyOf(needs[1]) ?? color }];
    }
    case 'healed':
      return ['fx_heal', at];
    case 'pulse_charging':
      return ['fx_pulse_charge', { ...at, radius: e.radius, seconds: e.steps / STEPS_PER_SECOND }];
    case 'pulse_fired':
      return ['fx_pulse', { ...at, radius: e.radius }];
    case 'charge_left':
      return ['fx_charge', { ...at, radius: e.radius, seconds: e.steps / STEPS_PER_SECOND }];
    case 'charge_fired':
      return ['fx_discharge', { ...at, radius: e.radius }];
    case 'damaged':
      return ['fx_hurt', { ...at, radius: radiusOf(e.who), angle: e.angle }];
    case 'died':
      return ['fx_dissolve', { ...at, radius: radiusOf(e.who) }];
    case 'discovered': {
      const radius = rareFind(e.kind, e.id, content);
      return radius === null ? null : ['fx_discovery', { ...at, radius }];
    }
    case 'warning_started':
      return ['fx_warn', { ...at, radius: e.radius, angle: e.angle, reach: e.reach, who: e.who }];
    case 'spore_burst':
      return ['fx_spore_cloud', { ...at, radius: e.radius, seconds: e.steps / STEPS_PER_SECOND }];
    case 'event_warned':
    case 'event_started': {
      // The tint is the kind's colour, so a new event of a known kind needs no change here.
      const kind = content.events.get(e.id)?.effect.kind;
      const look = kind === undefined ? undefined : EVENT_LOOK[kind];
      if (look === undefined) return null;
      const held = e.type === 'event_started';
      return [
        'fx_event',
        { ...at, radius: EVENT_RADIUS, ...look, seconds: e.steps / STEPS_PER_SECOND, held },
      ];
    }
    default:
      return null;
  }
}

/**
 * How far an organism's warning is: a biter's until it lunges or is stunned, a swelling until it bursts
 * (game-core's organisms/spores.ts); null after, and once it is dead.
 */
export function warningIn(world: World): WarningOf {
  return (who) => {
    const d = world.organisms[who];
    if (!d || d.health <= 0) return null;
    const touch = d.kind.onTouch;
    if (touch && d.swellFrom !== UNTOUCHED) {
      const into = world.step - d.swellFrom;
      return into < touch.warn ? into / touch.warn : null;
    }
    if (!d.bite || d.attack.phase !== 'warn') return null;
    return (world.step - d.attack.warned) / d.bite.warn;
  };
}

/**
 * A burst has no event: its end step changes when one starts (game-core's effects/burst.ts). Called after each
 * `advance`, it tells the wake of a burst begun since the last call, from where the creature is.
 */
export function burstsIn(world: World): () => [EffectId, Cue] | null {
  let until = world.creature.burstUntil;
  return () => {
    const c = world.creature;
    if (c.burstUntil === until) return null;
    until = c.burstUntil;
    if (!c.burst || c.burstUntil <= world.step) return null;
    const seconds = (c.burstUntil - world.step) / STEPS_PER_SECOND + WAKE_FADE;
    // Where it began: the steps since then, back along its way.
    const since = (world.step - (c.burstUntil - c.burst.steps)) / STEPS_PER_SECOND;
    const at = { x: c.x - c.vx * since, z: c.y - c.vy * since };
    return ['fx_burst', { ...at, radius: c.radius, color: FAMILY.mobility, seconds }];
  };
}
