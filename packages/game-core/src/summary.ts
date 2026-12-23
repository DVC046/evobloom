// What a run comes to (docs/systems/simulation.md#the-summary): tallied from the events of every step, live or in a
// replay, and read with the world it ended in.
import { PLAYER } from './damage';
import type { EndReason } from './events';
import { RULES_VERSION, type World } from './world';

/** What it ate of one kind. */
export interface Meal {
  readonly id: string;
  /** Eaten up whole; 0 when it only took bites. */
  readonly count: number;
  /** Biomass it gained, single bites included. */
  readonly biomass: number;
}

/** What one kind did to it. */
export interface Harm {
  readonly id: string;
  readonly hits: number;
  readonly damage: number;
}

/** Plain data: equal runs give equal summaries, and JSON keeps them. */
export interface RunSummary {
  readonly seed: number;
  readonly rules: number;
  readonly body: string;
  /** Null while the run goes on. */
  readonly outcome: EndReason | null;
  /** How long it took, in steps; time spent on a choice is none. */
  readonly steps: number;
  readonly sizeClass: number;
  readonly energy: number;
  readonly biomass: number;
  /** In the order they grew, the starting adaptation first. */
  readonly mutations: readonly { readonly id: string; readonly rank: number }[];
  /** Steps of the objective done, of how many. */
  readonly objective: { readonly done: number; readonly of: number };
  /** In the order it first ate each. */
  readonly eaten: readonly Meal[];
  /** In the order each first hurt it. */
  readonly hurtBy: readonly Harm[];
  /** The content id of what killed it, or null. */
  readonly killedBy: string | null;
}

/** Counts a run's events. `take` the world once after every `step`, then ask for the `summary`. */
export class RunTally {
  // Maps in the order of their first entry, which the run decides.
  private readonly eaten = new Map<string, Meal>();
  private readonly harm = new Map<string, Harm>();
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
      mutations: c.mutations.map(({ mutation, rank }) => ({ id: mutation.id, rank })),
      objective: { done: world.objective.done, of: world.content.objective.steps.length },
      eaten: [...this.eaten.values()],
      hurtBy: [...this.harm.values()],
      killedBy: this.killedBy,
    };
  }
}
