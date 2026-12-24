// What a run comes to (docs/systems/simulation.md#the-summary): tallied from the events of every step, live or in a
// replay, and read with the world it ended in. The type is @eb/shared's, which the host's `finishRun` takes too.
import type { Harm, Meal, RunSummary } from '@eb/shared/schemas';
import { PLAYER } from './damage';
import { RULES_VERSION, type World } from './world';

export type { Harm, Meal, RunSummary };

/** Counts a run's events. `take` the world once after every `step`, then ask for the `summary`. */
export class RunTally {
  // Maps in the order of their first entry, which the run decides.
  private readonly eaten = new Map<string, Meal>();
  private readonly harm = new Map<string, Harm>();
  private readonly discoveries: string[] = [];
  private choices = 0;
  private killedBy: string | null = null;

  private ate(id: string, count: number, biomass: number): void {
    const so = this.eaten.get(id);
    this.eaten.set(id, { id, count: (so?.count ?? 0) + count, biomass: (so?.biomass ?? 0) + biomass });
  }

  take(world: World): void {
    for (const e of world.events) {
      if (e.type === 'fed') this.ate(e.id, e.left === 0 ? 1 : 0, e.biomass);
      else if (e.type === 'eaten' && e.by === PLAYER) this.ate(e.id, 1, e.biomass);
      else if (e.type === 'damaged' && e.who === PLAYER) {
        const so = this.harm.get(e.id);
        this.harm.set(e.id, { id: e.id, hits: (so?.hits ?? 0) + 1, damage: (so?.damage ?? 0) + e.amount });
      } else if (e.type === 'died' && e.who === PLAYER) this.killedBy = e.id;
      else if (e.type === 'mutated') this.choices += 1;
      else if (e.type === 'discovered') this.discoveries.push(e.id);
    }
  }

  summary(world: World): RunSummary {
    const { creature: c } = world;
    return {
      seed: world.seed,
      rules: RULES_VERSION,
      body: world.body.id,
      outcome: world.ended,
      steps: world.step,
      sizeClass: c.sizeClass,
      energy: c.energy,
      biomass: c.biomass,
      choices: this.choices,
      mutations: c.mutations.map(({ mutation, rank }) => ({ id: mutation.id, rank })),
      objective: { done: world.objective.done, of: world.content.objective.steps.length },
      eaten: [...this.eaten.values()],
      hurtBy: [...this.harm.values()],
      killedBy: this.killedBy,
      discoveries: [...this.discoveries],
    };
  }
}
