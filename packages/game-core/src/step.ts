// One step of 1/60 s (ADR 0002, docs/systems/simulation.md#the-step): the frame goes in, the systems run in
// one fixed order, events come out. This file is a shared hub: a card fills in its system's line in SYSTEMS
// (or adds one at its place in the order), after a fresh read.
import { behave } from './behaviours/behaviours';
import { swim } from './creature/creature';
import { grow } from './creature/grow';
import { discover } from './discover';
import { playEffects } from './effects/effects';
import { endRun } from './events';
import { direct } from './events/director';
import { evolve, reroll, takeCard } from './evolve/evolve';
import { feed, forage } from './feed';
import { regrow } from './food/food';
import { clampFrame, type InputFrame, isHeld, packFrame, REROLL } from './input';
import { pursue } from './objective';
import { moveOrganisms } from './organisms/move';
import { keepPopulations } from './organisms/spawn';
import type { World } from './world';

export type System = (world: World) => void;

/** Takes the frame: in range, its newly pressed buttons, and into the trail. */
function takeInput(world: World, frame: InputFrame): void {
  const next = clampFrame(frame);
  world.pressed = next.buttons & ~world.input.buttons;
  world.input = next;
  world.trail.u32(packFrame(next));
}

/** Food grows back, and populations under their `min` are refilled out of sight. */
const spawns: System = (world) => {
  regrow(world);
  keepPopulations(world);
};

/** The order is the rules. Never sort, never skip. */
export const SYSTEMS: readonly (readonly [name: string, system: System])[] = [
  ['creature', swim], // the body swims, a circle against the rock
  ['behaviours', behave], // each organism picks what it does
  ['organisms', moveOrganisms], // organisms move, and attacks go on
  ['contacts', feed], // the creature feeds
  ['foraging', forage], // organisms graze
  ['effects', playEffects], // the mutations' effects: magnet, pulse, regeneration, camouflage
  ['growth', grow], // size classes
  ['evolution', evolve], // an offer when it is ready
  ['director', direct], // the pool's events: warned, started, ended
  ['spawns', spawns], // regrowth and populations
  ['objective', pursue], // its steps, and the run's end
  ['discoveries', discover], // what the run met first, from the step's events
];

/**
 * Advances the world by one step. A world that has ended does not change; its events are over. Nor does one
 * with an open offer, until a frame takes one of its cards; a reroll changes the cards and is no step. Giving up is a step at any time, and does nothing else.
 */
export function step(world: World, frame: InputFrame): void {
  world.events.length = 0;
  if (world.ended !== null) return;
  if (isHeld(clampFrame(frame), 'quit')) {
    takeInput(world, frame);
    endRun(world, 'quit', world.creature.x, world.creature.y);
    world.step += 1;
    return;
  }
  if (world.offer !== null && clampFrame(frame).choose === REROLL) {
    if (reroll(world)) takeInput(world, frame);
    return;
  }
  if (world.offer !== null && !takeCard(world, clampFrame(frame).choose)) return;
  takeInput(world, frame);
  for (const [, system] of SYSTEMS) system(world);
  world.step += 1;
}
