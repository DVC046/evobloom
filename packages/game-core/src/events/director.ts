// The director (docs/systems/ecosystem.md#events): it picks the pool's events, one at a time, warns of each and
// brings and takes away what it does.
import { TAU } from '@eb/shared';
import type { Organism } from '@eb/shared/schemas';
import { emit } from '../events';
import { clearAway, layOut } from '../food/food';
import { createDweller } from '../organisms/organism';
import { isOutOfSight, spawnOrganism } from '../organisms/spawn';
import { cooldownOf } from '../pressure';
import { stream, type World } from '../world';
import { planOf } from './plan';
import type { Director, Happening } from './state';

/** Steps between the end of one event and the choice of the next: drawn from these. */
export const REST = { min: 300, max: 900 } as const;

const streamOf = (world: World) => stream(world, 'director');

/** Draws an event by weight among those that may come and have a place, and warns of it. */
function choose(world: World, director: Director): void {
  const { step } = world;
  const rng = streamOf(world);
  const may = director.events.flatMap((event, index) =>
    event.weight > 0 && step >= (director.readyAt[index] as number) ? [{ event, index }] : [],
  );
  while (may.length > 0) {
    const drawn = rng.weighted(
      may,
      may.map(({ event }) => event.weight),
    );
    const { event, index } = drawn;
    const plan = planOf(world, rng, event);
    if (!plan) {
      may.splice(may.indexOf(drawn), 1);
      // No place for it now: not asked again in every step.
      director.readyAt[index] = step + REST.min;
      continue;
    }
    const begins = step + event.warn;
    director.now = { ...plan, index, event, begins, ends: begins + event.duration, begun: false };
    emit(world, { type: 'event_warned', x: plan.x, y: plan.y, id: event.id, steps: event.warn });
    return;
  }
}

/** Those who come only while an event lasts: as many as its biome's numbers say, drawn. */
function bringGuests(world: World, event: string): void {
  const { organisms, content } = world;
  for (const { organism, min, max } of content.biome.populations) {
    const kind = content.organisms.get(organism);
    if (kind?.appearsWhen?.event !== event) continue;
    let alive = 0;
    for (const d of organisms) if (d.id === organism && d.health > 0) alive++;
    for (const count = streamOf(world).int(min, max); alive < count; alive++) {
      const guest = spawnOrganism(world, kind);
      if (!guest) break;
      guest.visit = 'visits';
    }
  }
}

function begin(world: World, director: Director, now: Happening): void {
  const { organisms, content } = world;
  const { effect, id } = now.event;
  now.begun = true;
  if (effect.kind === 'migration') {
    const kind = content.organisms.get(effect.organism) as Organism;
    // Those of the last one who are still here count: never more than `count` at once.
    let here = 0;
    for (const d of organisms) if (d.id === kind.id && d.health > 0 && d.visit !== 'lives') here++;
    for (const { x, y } of now.places.slice(here)) {
      // No den and no territory: it follows its way.
      const guest = createDweller(organisms.length, kind, x, y, Number.POSITIVE_INFINITY);
      guest.heading = streamOf(world).range(0, TAU);
      guest.facing = guest.heading;
      guest.visit = 'visits';
      guest.way = now.way;
      organisms.push(guest);
    }
  } else layOut(world.food, director.larder[now.index] as number, now.places, world.step + 1);
  bringGuests(world, id);
  emit(world, { type: 'event_started', x: now.x, y: now.y, id, steps: now.event.duration });
}

function end(world: World, director: Director, now: Happening): void {
  const { event, index, places } = now;
  if (event.effect.kind !== 'migration')
    clearAway(world.food, director.larder[index] as number, places.length);
  for (const d of world.organisms) if (d.visit === 'visits') d.visit = 'leaves';
  director.now = null;
  director.readyAt[index] = world.step + cooldownOf(world, event.cooldown);
  director.nextAt = world.step + streamOf(world).int(REST.min, REST.max);
  emit(world, { type: 'event_ended', x: now.x, y: now.y, id: event.id });
}

/** The director's system in the step. */
export function direct(world: World): void {
  const { director, step } = world;
  const { now } = director;
  if (!now) {
    if (step >= director.nextAt) choose(world, director);
  } else if (!now.begun) {
    if (step >= now.begins) begin(world, director, now);
  } else if (step >= now.ends) end(world, director, now);
  // Who leaves is gone once the player cannot see it.
  for (const d of world.organisms)
    if (d.visit === 'leaves' && d.health > 0 && isOutOfSight(world, d.x, d.y)) d.health = 0;
}
