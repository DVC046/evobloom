// The event on the HUD: the banner's numbers, the migration's arrow and the sounds named for the audio.
import { createDweller, type SimEvent, type World } from '@eb/game-core';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../../game/samples';
import { Session } from '../../game/session';
import { InputState } from '../../input/state';
import { FIND_SECONDS, Finds } from './find';
import { hudOf, type Sight } from './projection';
import { EVENT_SOUNDS, eventSoundOf } from './sounds';

const make = () =>
  new Session({ map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 }, new InputState('keys'));

/** Ten pixels a unit, the creature at (200, 300), the arrows' box the whole window. */
const sightOn = ({ creature: c }: World): Sight => ({
  window: { left: 0, top: 0, right: 400, bottom: 600 },
  edge: { left: 0, top: 0, right: 400, bottom: 600 },
  place: (x, y) => ({ x: 200 + (x - c.x) * 10, y: 300 + (y - c.y) * 10 }),
});

/** Sets the event of `kind` warning, to begin in `warn` steps from now, its place `dx` right of the creature. */
function warn(world: World, kind: string, warn: number, dx = 0) {
  const index = world.director.events.findIndex((e) => e.effect.kind === kind);
  const event = world.director.events[index];
  if (!event) throw new Error(`no ${kind} in the sample's biome`);
  const begins = world.step + warn;
  const { x, y } = world.creature;
  const now = {
    index,
    event,
    begins,
    ends: begins + event.duration,
    begun: false,
    x: x + dx,
    y,
    places: [],
    way: null,
  };
  world.director.now = now;
  return now;
}

describe("a rare find's label", () => {
  const found = (id: string, x: number, y: number, kind = 'organism') =>
    ({ type: 'discovered', step: 0, kind, id, x, y }) as SimEvent;

  it('names the find over its place, whole in the window, and goes after its time', () => {
    const { world } = make();
    const rare = [...world.content.organisms.values()].find((o) => o.rarity === 'rare');
    const common = [...world.content.organisms.values()].find((o) => o.rarity === 'common');
    const hidden = world.content.synergies.find((s) => s.hidden);
    if (!rare || !common || !hidden) throw new Error('the sample has no rare find to test');
    const { x, y } = world.creature;
    const finds = new Finds();
    finds.tick(0.1, [found(common.id, x, y), found(hidden.id, x, y, 'synergy')], world);
    expect(finds.now).toBeNull();
    finds.tick(0.1, [found(rare.id, x, y)], world);
    const label = () => hudOf(world, sightOn(world), finds.now).find;
    expect(label()).toEqual({ key: `organism:${rare.id}`, name: rare.name, x: 200, y: 300 });
    // Paused, it stays.
    finds.tick(0, [], world);
    expect(label()).not.toBeNull();
    finds.tick(FIND_SECONDS, [], world);
    expect(label()).toBeNull();
    finds.tick(0.1, [found(rare.id, x - 18, y - 30)], world);
    expect(label()).toMatchObject({ x: 100, y: 64 });
  });
});

describe('the event banner', () => {
  it('waits while an offer is open', () => {
    const { world } = make();
    warn(world, 'bloom', 60);
    world.offer = { cards: [] } as unknown as World['offer'];
    expect(hudOf(world, null).event).toBeNull();
    world.offer = null;
    expect(hudOf(world, null).event).not.toBeNull();
  });

  it('counts whole seconds to its beginning, then to its end, and is gone after', () => {
    const { world } = make();
    expect(hudOf(world, null).event).toBeNull();
    const now = warn(world, 'bloom', STEPS_PER_SECOND * 2 + 1);
    const { name, hint, id } = now.event;
    expect(hudOf(world, null).event).toEqual({ id, name, hint, kind: 'bloom', phase: 'warned', seconds: 3 });
    world.step = now.begins - 1;
    expect(hudOf(world, null).event?.seconds).toBe(1);
    now.begun = true;
    world.step = now.begins;
    expect(hudOf(world, null).event).toMatchObject({
      phase: 'begun',
      seconds: now.event.duration / STEPS_PER_SECOND,
    });
    world.step = now.ends;
    expect(hudOf(world, null).event?.seconds).toBe(1);
    world.ended = 'quit';
    expect(hudOf(world, null).event).toBeNull();
  });
});

describe("the migration's arrow", () => {
  it('points where it enters while it warns, only out of view; no other kind has one', () => {
    const { world } = make();
    warn(world, 'migration', 240, 40);
    expect(hudOf(world, sightOn(world)).eventArrow).toMatchObject({ x: 400, y: 300, angle: 0 });
    expect(hudOf(world, null).eventArrow).toBeNull();
    warn(world, 'migration', 240, 10);
    expect(hudOf(world, sightOn(world)).eventArrow).toBeNull();
    warn(world, 'bloom', 240, 40);
    expect(hudOf(world, sightOn(world)).eventArrow).toBeNull();
  });

  it('then at the nearest of those it brought, until one is in view', () => {
    const { world } = make();
    const now = warn(world, 'migration', 0, 40);
    now.begun = true;
    const effect = now.event.effect;
    if (effect.kind !== 'migration') throw new Error('not a migration');
    const kind = world.content.organisms.get(effect.organism);
    if (!kind) throw new Error('no migrant in the sample');
    const { x, y } = world.creature;
    const place = (dy: number) => {
      const d = createDweller(world.organisms.length, kind, x, y + dy);
      world.organisms.push(d);
      return d;
    };
    const far = place(-50);
    const near = place(40);
    // Who lives in the pool is no guest of the event.
    expect(hudOf(world, sightOn(world)).eventArrow).toBeNull();
    far.visit = 'visits';
    near.visit = 'visits';
    expect(hudOf(world, sightOn(world)).eventArrow).toMatchObject({ x: 200, y: 600, angle: 90 });
    far.y = y - 5;
    expect(hudOf(world, sightOn(world)).eventArrow).toBeNull();
  });
});

describe('the sounds of an event', () => {
  it('names one for its warning, its beginning and its end, where it is, by its kind', () => {
    const { world } = make();
    const event = world.director.events[0];
    if (!event) throw new Error('no event in the sample');
    const events = world.content.events;
    const at = { x: 3, y: 4 };
    const heard: SimEvent[] = [
      { type: 'event_warned', ...at, id: event.id, steps: 180 },
      { type: 'event_started', ...at, id: event.id, steps: 600 },
      { type: 'event_ended', ...at, id: event.id },
    ] as SimEvent[];
    expect(heard.map((e) => eventSoundOf(e, events))).toEqual(
      Object.values(EVENT_SOUNDS).map((sound) => ({ sound, id: event.id, kind: event.effect.kind, ...at })),
    );
    expect(eventSoundOf({ type: 'run_ended', ...at } as unknown as SimEvent, events)).toBeNull();
  });
});
