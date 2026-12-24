// The sounds an event's moments ask for (docs/game/12-audio.md: "an event's horn"), named here for the audio of
// M5.C1, which plays each at the event's place, by its kind. Nothing plays them before it.

import type { SimEvent } from '@eb/game-core';
import type { EcoEvent } from '@eb/shared/schemas';

export const EVENT_SOUNDS = {
  event_warned: 'sfx_event_horn',
  event_started: 'sfx_event_begin',
  event_ended: 'sfx_event_end',
} as const;

export type EventSound = (typeof EVENT_SOUNDS)[keyof typeof EVENT_SOUNDS];

export interface EventCue {
  readonly sound: EventSound;
  /** The event's id and its kind of effect: a recipe may differ by kind, never by id. */
  readonly id: string;
  readonly kind: EcoEvent['effect']['kind'] | null;
  /** Where it points, in u: the sound comes from there. */
  readonly x: number;
  readonly y: number;
}

/** The sound of one thing heard (`Session.heard`), or null when it is no event's moment. */
export function eventSoundOf(
  e: SimEvent,
  events: ReadonlyMap<string, Pick<EcoEvent, 'effect'>>,
): EventCue | null {
  if (e.type !== 'event_warned' && e.type !== 'event_started' && e.type !== 'event_ended') return null;
  const kind = events.get(e.id)?.effect.kind ?? null;
  return { sound: EVENT_SOUNDS[e.type], id: e.id, kind, x: e.x, y: e.y };
}
