// From the simulation's events to the moments that sound, by kind only: no content id is read here.
import { PLAYER, type SimEvent, type World } from '@eb/game-core';
import type { SoundMoment } from '@eb/shared/schemas';
import { rareFind } from '../rendering/effects/cues';
import { eventSoundOf } from '../ui/hud/sounds';
import type { CueAbout } from './plan';

/** A moment to be heard, what it is about and where it happened (u). */
export interface Moment {
  readonly on: SoundMoment;
  readonly about: CueAbout;
  readonly x: number;
  readonly y: number;
  /** It concerns the whole pool: heard from however far. */
  readonly poolWide: boolean;
}

/** What an event of this world sounds like, or null when it is silent. */
export function momentOf(e: SimEvent, world: World): Moment | null {
  const { creature, content } = world;
  const at = { x: e.x, y: e.y, poolWide: false };
  switch (e.type) {
    case 'fed':
      return { ...at, on: 'fed', about: { sizeClass: creature.sizeClass } };
    case 'eaten':
      // A whole organism is a meal too; what others eat is their own affair.
      return e.by === PLAYER ? { ...at, on: 'fed', about: { sizeClass: creature.sizeClass } } : null;
    case 'grew':
      return { ...at, on: e.type, about: { sizeClass: e.sizeClass } };
    case 'mutated': {
      const family = content.mutations.get(e.id)?.family;
      return { ...at, on: e.type, about: family ? { family } : {} };
    }
    case 'discovered':
      // Only a rare find, as with its effect: everything else met has its own sound already.
      return rareFind(e.kind, e.id, content) === null ? null : { ...at, on: e.type, about: {} };
    case 'energy_collected':
    case 'damaged':
    case 'warning_started':
    case 'pulse_fired':
      return { ...at, on: e.type, about: {} };
    case 'event_warned':
    case 'event_started':
    case 'event_ended': {
      const eventKind = eventSoundOf(e, content.events)?.kind;
      return { ...at, on: e.type, about: eventKind ? { eventKind } : {}, poolWide: true };
    }
    default:
      return null;
  }
}
