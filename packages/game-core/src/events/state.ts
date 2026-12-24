// The director's state (docs/systems/ecosystem.md#events): what may happen in this pool, what does now, and the
// places in `world.food` kept for what events bring.
import type { Biome, EcoEvent, Resource } from '@eb/shared/schemas';
import type { Hasher } from '../hash';
import type { Way } from '../organisms/way';
import type { WorldMap } from '../world';

export interface Place {
  readonly x: number;
  readonly y: number;
}

/** One event from its warning to its end. */
export interface Happening {
  /** Its index in `Director.events`. */
  readonly index: number;
  readonly event: EcoEvent;
  /** The steps its effect begins and ends. */
  readonly begins: number;
  readonly ends: number;
  begun: boolean;
  /** Where the warning points (u). */
  readonly x: number;
  readonly y: number;
  /** Where each thing it brings will come (u): food, or who enters. */
  readonly places: readonly Place[];
  /** Who enters crosses the pool along it. */
  readonly way: Way | null;
}

export interface Director {
  /** The biome's events, in its order. */
  readonly events: readonly EcoEvent[];
  /** By event: the first of its places in `world.food`, after the map's spots. */
  readonly larder: readonly number[];
  /** What lies in those places, all events' in turn. */
  readonly stock: readonly Resource[];
  /** By event: the first step it may be chosen. */
  readonly readyAt: number[];
  /** The first step the next may be chosen. */
  nextAt: number;
  now: Happening | null;
}

/** The first event comes up to this many steps after the biome's calm. */
export const FIRST_WITHIN = 600;
/** So many places take the crystals' part in a pool without a spot for a surge. */
export const SURGE_PLACES = 5;

/** The map's spots where a resource grows. */
export function spotsOf(map: WorldMap, biome: Biome, resource: string): WorldMap['spots'] {
  return map.spots.filter((s) => biome.spots[s.kind] === resource);
}

/** Throws on an event, or what one brings, that the content does not have. */
export function createDirector(
  map: WorldMap,
  biome: Biome,
  content: {
    readonly events: ReadonlyMap<string, EcoEvent>;
    readonly resources: ReadonlyMap<string, Resource>;
    readonly organisms: ReadonlyMap<string, unknown>;
  },
  nextAt: number,
): Director {
  const events: EcoEvent[] = [];
  const larder: number[] = [];
  const stock: Resource[] = [];
  for (const id of biome.events) {
    const event = content.events.get(id);
    if (!event) throw new RangeError(`createWorld: no event "${id}" in the content`);
    const { effect } = event;
    events.push(event);
    larder.push(map.spots.length + stock.length);
    if (effect.kind === 'migration') {
      if (!content.organisms.has(effect.organism))
        throw new RangeError(`createWorld: no organism "${effect.organism}" in the content`);
      continue;
    }
    const resource = content.resources.get(effect.resource);
    if (!resource) throw new RangeError(`createWorld: no resource "${effect.resource}" in the content`);
    const count =
      effect.kind === 'bloom'
        ? effect.count
        : effect.perSpot * (spotsOf(map, biome, effect.resource).length || SURGE_PLACES);
    for (let i = 0; i < count; i++) stock.push(resource);
  }
  return { events, larder, stock, readyAt: events.map((e) => e.earliest), nextAt, now: null };
}

export function hashDirector(h: Hasher, { readyAt, nextAt, now }: Director): void {
  h.nums(readyAt).num(nextAt);
  if (!now) {
    h.u32(0);
    return;
  }
  h.u32(now.begun ? 2 : 1)
    .str(now.event.id)
    .u32(now.begins)
    .u32(now.ends)
    .u32(now.places.length);
  for (const { x, y } of now.places) h.num(x).num(y);
}
