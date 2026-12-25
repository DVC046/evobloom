// Sets a moment of the run up through the module the page itself runs, for what play brings only in its own time: on
// a busy machine a run may take minutes to come there. That play does bring it is the simulation's tests.
import type { Page } from '@playwright/test';

export type EventKind = 'bloom' | 'surge' | 'migration';

/** Makes the event of `kind` the pool's next, now. */
export const callEvent = (page: Page, kind: EventKind): Promise<void> =>
  page.evaluate(async (kind) => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const d = world.director;
    d.events.forEach((e: { effect: { kind: string } }, i: number) => {
      d.readyAt[i] = e.effect.kind === kind ? 0 : 1e9;
    });
    d.nextAt = world.step;
  }, kind);

/** Puts the creature at the place of the event that warns or goes on now. */
export const goToEvent = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { creature, director } = currentSession().world;
    creature.x = director.now.x;
    creature.y = director.now.y;
  });

/** Every biter leaves the creature alone from now on. */
export const calm = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    for (const o of currentSession().world.organisms) {
      if (!o.bite) continue;
      o.ignoreUntil = 1e9;
      o.attack.phase = 'idle';
    }
  });

/** The predator hunts the creature from right on top of it, whatever its size; the creature is whole. */
export const bringPredator = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const { creature: c, step } = world;
    c.health = c.maxHealth;
    const predator = world.organisms.find((o: { id: string }) => o.id === 'basic_predator');
    Object.assign(predator, { x: c.x, y: c.y, denX: c.x, denY: c.y, health: predator.kind.health });
    // PLAYER is -1.
    Object.assign(predator, { sizeClass: 9, prey: -1, chaseUntil: step + 600 });
    Object.assign(predator, { ignoreUntil: 0, stunnedUntil: 0, detourUntil: 0 });
  });

/**
 * A small hunter gives chase from out of an upright phone's view, held there frame by frame while the page lives, and
 * whole: the first pool's first hunter dies in a fight of its own within 300 steps, and a call may come later.
 */
export const chaseFromAfar = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { world } = currentSession();
    const hunter = world.organisms.find((o: { id: string }) => o.id === 'small_hunter');
    // It notices the creature from 6 u; the phone sees 4.5 u to each side.
    const AWAY = 5.7;
    const hold = () => {
      const { creature: c, map, step } = world;
      const side = c.x < map.width / 2 ? 1 : -1;
      Object.assign(hunter, {
        x: c.x + side * AWAY,
        y: c.y,
        health: hunter.kind.health,
        prey: -1,
        chaseUntil: step + 600,
        ignoreUntil: 0,
      });
      hunter.attack.phase = 'idle';
      requestAnimationFrame(hold);
    };
    hold();
  });

/**
 * Three dangers round the creature from the next step on: the predator lunges at it from the left, the drifter it
 * touches on its right swells, and the migration warns there (call `callEvent` first and let it warn). Everything
 * else that bites leaves it alone.
 */
export const threeDangers = async (page: Page): Promise<void> => {
  await calm(page);
  await goToEvent(page);
  await bringPredator(page);
  await page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    const { creature: c, organisms } = currentSession().world;
    const named = (id: string) => organisms.find((o: { id: string }) => o.id === id);
    const predator = named('basic_predator');
    predator.x = c.x - c.radius - predator.radius - 0.4;
    const drifter = named('spore_drifter');
    Object.assign(drifter, {
      x: c.x + c.radius + drifter.radius - 0.05,
      y: c.y,
      health: drifter.kind.health,
    });
  });
};

/** Sets the colour-blind patterns (docs/systems/settings.md), as their switch does. */
export const setPatterns = (page: Page, patterns: boolean): Promise<void> =>
  page.evaluate(async (patterns) => {
    const path = '/src/settings/settings.ts';
    const { updateSettings } = await import(/* @vite-ignore */ path);
    updateSettings({ patterns });
  }, patterns);

/** Every organism of this id swims beside the creature, held there frame by frame for so many steps. */
export const keepBeside = (page: Page, id: string, steps: number): Promise<void> =>
  page.evaluate(
    async ({ id, steps }) => {
      const path = '/src/game/current.ts';
      const { currentSession } = await import(/* @vite-ignore */ path);
      const { world } = currentSession();
      const until = world.step + steps;
      const hold = () => {
        const { creature: c } = world;
        for (const o of world.organisms)
          if (o.id === id && o.health > 0) Object.assign(o, { x: c.x + 1.5, y: c.y });
        if (world.step < until) requestAnimationFrame(hold);
      };
      hold();
    },
    { id, steps },
  );

/** The creature has the energy for its next evolution: an offer opens with the next steps. */
export const openOffer = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/game/current.ts';
    const { currentSession } = await import(/* @vite-ignore */ path);
    currentSession().world.creature.energy += 40;
  });

/** The result of a won run with something in each of its parts, over the result on screen; its species is the profile's first. */
export const showResult = (page: Page): Promise<void> =>
  page.evaluate(async () => {
    const path = '/src/app/flow.ts';
    const { useFlow } = await import(/* @vite-ignore */ path);
    useFlow.getState().finish({
      outcome: 'goal',
      steps: 5400,
      sizeClass: 4,
      mutations: [
        { id: 'propulsion_tail', family: 'mobility', name: 'mutation.propulsion_tail.name', rank: 2 },
      ],
      killedBy: null,
      energy: 104,
      objective: { done: 3, of: 3 },
      discoveries: [{ id: 'spore_drifter', kind: 'organism', name: 'organism.spore_drifter.name' }],
      insight: { gained: 12, total: 40, next: { name: 'research.second_look.name', cost: 30 } },
      species: { id: 'species_1', name: 'Velo-testa media' },
    });
  });
