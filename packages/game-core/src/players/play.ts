// A whole run by a scripted player, and what is counted of it (docs/systems/balance.md).
import { PLAYER } from '../damage';
import type { InputFrame } from '../input';
import { objectiveProgress } from '../objective';
import { step } from '../step';
import { type RunSummary, RunTally } from '../summary';
import type { World } from '../world';
import type { Player } from './player';

export interface PlayOptions {
  readonly player: Player;
  /** The run stops here, unended (steps). */
  readonly most: number;
  /** Called after every step, while its events can be read. It must not write the world. */
  readonly onStep?: (world: World, frame: InputFrame) => void;
}

export interface Played {
  readonly summary: RunSummary;
  /** The step the creature was first hurt; null when it never was. */
  readonly firstHurt: number | null;
  /** Every card that was shown, by mutation, and every one taken. */
  readonly offered: readonly string[];
  readonly taken: readonly string[];
  /** The synergies that turned on, in order. */
  readonly synergies: readonly string[];
  /** The objective's steps, by index, that were the current one after a step: one that passes at once is not. */
  readonly stepsShown: readonly number[];
}

/** Plays a world to its end, or for `most` steps. */
export function playRun(world: World, { player, most, onStep }: PlayOptions): Played {
  const tally = new RunTally();
  let firstHurt: number | null = null;
  const offered: string[] = [];
  const taken: string[] = [];
  const synergies: string[] = [];
  const stepsShown = new Set<number>();
  while (world.ended === null && world.step < most) {
    const frame = player.frame(world);
    step(world, frame);
    tally.take(world);
    for (const e of world.events) {
      if (e.type === 'damaged' && e.who === PLAYER) firstHurt ??= e.step;
      else if (e.type === 'evolution_ready') offered.push(...e.cards.map((card) => card.id));
      else if (e.type === 'mutated') taken.push(e.id);
      else if (e.type === 'synergy_on') synergies.push(e.id);
    }
    const now = objectiveProgress(world);
    if (now) stepsShown.add(now.index);
    onStep?.(world, frame);
  }
  return { summary: tally.summary(world), firstHurt, offered, taken, synergies, stepsShown: [...stepsShown] };
}
