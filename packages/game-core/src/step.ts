// One step of 1/60 s (ADR 0002, docs/systems/simulation.md#the-step): the frame goes in, the systems run in
// one fixed order, events come out. This file is a shared hub: a card fills in its system's line in SYSTEMS
// (or adds one at its place in the order), after a fresh read.
import { swim } from './creature/creature';
import { grow } from './creature/grow';
import { feed } from './feed';
import { regrow } from './food/food';
import { clampFrame, type InputFrame, packFrame } from './input';
import type { World } from './world';

export type System = (world: World) => void;

/** Takes the frame: in range, its newly pressed buttons, and into the trail. */
function takeInput(world: World, frame: InputFrame): void {
  const next = clampFrame(frame);
  world.pressed = next.buttons & ~world.input.buttons;
  world.input = next;
  world.trail.u32(packFrame(next));
}

/** A system whose card has not come yet. */
const none: System = () => {};

/** The order is the rules. Never sort, never skip. */
export const SYSTEMS: readonly (readonly [name: string, system: System])[] = [
  ['creature', swim], // the body swims, a circle against the rock
  ['behaviours', none], // each organism picks what it does
  ['organisms', none], // organisms move
  ['contacts', feed], // feeding, bites, spores
  ['effects', none], // the mutations' effects
  ['growth', grow], // size classes, and evolution when it is ready
  ['director', none], // the pool's events: warned, started, ended
  ['spawns', regrow], // populations and regrowth
  ['objective', none], // its steps, and the run's end
];

/** Advances the world by one step. A world that has ended does not change; its events are over. */
export function step(world: World, frame: InputFrame): void {
  world.events.length = 0;
  if (world.ended !== null) return;
  takeInput(world, frame);
  for (const [, system] of SYSTEMS) system(world);
  world.step += 1;
}
