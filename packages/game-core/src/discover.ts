// Discoveries (docs/game/08-discovery.md#what-can-be-discovered, docs/systems/simulation.md#discoveries): what the run
// met for the first time, by the table's rules. An organism seen for a moment or eaten, a mutation grown, a synergy
// turned on, an event lived through to its end, food that `discovery` marks absorbed. The run lists all it met; what
// is new to the player is the host's, against the archive. Only reads the step's events and the world: nothing
// else changes, so a replay meets the same in the same order.
import type { DiscoveryKind } from '@eb/shared/schemas';
import { PLAYER } from './damage';
import { emit } from './events';
import type { World } from './world';

/**
 * Seen: an organism's edge within this of the creature's centre (u). The narrowest view shows 9 u across its
 * short side round the smallest creature (the client's `FRAMING`) and twice that along the other: on every layout
 * this is on the screen, or at its edge.
 */
export const SEEN_RADIUS = 5;
/** Seen for a moment: steps in view, together over the run, half a second. */
export const SEEN_STEPS = 30;

/** What the run has met. Follows from the events, so it is not hashed. */
export interface Discovering {
  /** `kind:id` of each discovery made. */
  readonly met: Set<string>;
  /** By organism id: the steps any of its kind was in view, and the last step counted. */
  readonly seen: Map<string, { steps: number; last: number }>;
}

export function createDiscovering(): Discovering {
  return { met: new Set(), seen: new Map() };
}

function meet(world: World, kind: DiscoveryKind, id: string, x: number, y: number): void {
  const key = `${kind}:${id}`;
  if (world.discovering.met.has(key)) return;
  world.discovering.met.add(key);
  emit(world, { type: 'discovered', kind, id, x, y });
}

/** Counts this step's sightings; an organism of a kind in view for `SEEN_STEPS` is met. */
function look(world: World): void {
  const { creature: c, organisms, discovering } = world;
  for (const o of organisms) {
    if (o.health <= 0) continue;
    const reach = SEEN_RADIUS + o.radius;
    const dx = o.x - c.x;
    const dy = o.y - c.y;
    if (dx * dx + dy * dy > reach * reach) continue;
    let seen = discovering.seen.get(o.id);
    if (!seen) {
      seen = { steps: 0, last: -1 };
      discovering.seen.set(o.id, seen);
    }
    if (seen.last === world.step) continue;
    seen.last = world.step;
    seen.steps += 1;
    if (seen.steps === SEEN_STEPS) meet(world, 'organism', o.id, o.x, o.y);
  }
}

/** The step's discoveries, after every other system: it reads what they emitted. */
export function discover(world: World): void {
  const { events, content, creature: c } = world;
  const count = events.length;
  for (let i = 0; i < count; i++) {
    const e = events[i];
    if (!e) continue;
    switch (e.type) {
      case 'eaten':
        if (e.by === PLAYER) meet(world, 'organism', e.id, e.x, e.y);
        break;
      case 'fed':
        if (e.left === 0 && content.resources.get(e.id)?.discovery) meet(world, 'resource', e.id, e.x, e.y);
        break;
      case 'mutated':
        meet(world, 'mutation', e.id, c.x, c.y);
        break;
      case 'synergy_on':
        meet(world, 'synergy', e.id, c.x, c.y);
        break;
      case 'event_ended':
        meet(world, 'event', e.id, e.x, e.y);
        break;
    }
  }
  look(world);
}
