// The run's objective (docs/systems/simulation.md#the-objective): its steps from the data, one after the other,
// and the run's end when all are done, or when the player gives up.
import type { Objective } from '@eb/shared/schemas';
import { emit, endRun } from './events';
import type { World } from './world';

export type ObjectiveStep = Objective['steps'][number];

export interface ObjectiveState {
  /** Steps done so far: the index of the current one. */
  done: number;
  /** Simulation steps in a row in the goal's light, while that is the current step. */
  held: number;
}

export interface ObjectiveProgress {
  /** The current step's index and kind. */
  readonly index: number;
  readonly kind: ObjectiveStep['kind'];
  /** How much of it is there, never more than `of`. */
  readonly now: number;
  readonly of: number;
}

/** Is the creature's centre in the light of the goal? */
function inLight({ creature: c, map }: World, radius: number): boolean {
  const dx = c.x - (map.goal.x + 0.5);
  const dy = c.y - (map.goal.y + 0.5);
  return dx * dx + dy * dy <= radius * radius;
}

/** Energy and evolutions count from the run's start, not from when their step came up. */
function measure(world: World, step: ObjectiveStep): { now: number; of: number } {
  switch (step.kind) {
    case 'collect_energy':
      return { now: world.creature.energy, of: step.amount };
    case 'evolve':
      // An open offer is not chosen yet. A threshold that passed without one counts, or the run could not be won.
      return { now: world.evolutions - (world.offer === null ? 0 : 1), of: step.count };
    case 'reach_goal':
      return { now: world.objective.held, of: Math.max(1, step.hold) };
  }
}

/** The current step and its progress, for the HUD; null once all are done. */
export function objectiveProgress(world: World): ObjectiveProgress | null {
  const index = world.objective.done;
  const step = world.content.objective.steps[index];
  if (!step) return null;
  const { now, of } = measure(world, step);
  return { index, kind: step.kind, now: Math.min(now, of), of };
}

/** The objective's line in the step: what is done is passed, several at once if they are; the last one wins the run. */
export function pursue(world: World): void {
  if (world.ended !== null) return;
  const { creature: c, objective } = world;
  const { steps } = world.content.objective;
  for (let step = steps[objective.done]; step; step = steps[objective.done]) {
    if (step.kind === 'reach_goal') objective.held = inLight(world, step.radius) ? objective.held + 1 : 0;
    const { now, of } = measure(world, step);
    if (now < of) return;
    emit(world, { type: 'objective_step', x: c.x, y: c.y, index: objective.done, kind: step.kind });
    objective.done += 1;
    objective.held = 0;
  }
  endRun(world, 'goal', c.x, c.y);
}
