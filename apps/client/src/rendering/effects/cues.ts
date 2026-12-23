// From the simulation's events to the effects they start, by kind only: no content id is read here.
import { PLAYER, type SimEvent, type World } from '@eb/game-core';
import { FAMILY } from '../palette';
import type { Cue, EffectId, WarningOf } from './show';

/** The effect an event of this world starts, or null. */
export function cueOf(e: SimEvent, world: World): [EffectId, Cue] | null {
  const { creature, organisms, content } = world;
  const at = { x: e.x, z: e.y };
  const radiusOf = (who: number) => (who === PLAYER ? creature.radius : (organisms[who]?.radius ?? 0));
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
      const family = content.mutations.get(e.id)?.family;
      return family ? ['fx_mutation', { ...at, color: FAMILY[family] }] : null;
    }
    case 'damaged':
      return ['fx_hurt', { ...at, radius: radiusOf(e.who), angle: e.angle }];
    case 'died':
      return ['fx_dissolve', { ...at, radius: radiusOf(e.who) }];
    case 'warning_started':
      return ['fx_warn', { ...at, radius: e.radius, angle: e.angle, reach: e.reach, who: e.who }];
    default:
      return null;
  }
}

/** How far an organism's warning is: null once it lunges, was stunned or is dead. */
export function warningIn(world: World): WarningOf {
  return (who) => {
    const biter = world.organisms[who];
    if (!biter?.bite || biter.health <= 0 || biter.attack.phase !== 'warn') return null;
    return (world.step - biter.attack.warned) / biter.bite.warn;
  };
}
