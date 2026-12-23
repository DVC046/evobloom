// The runner (docs/systems/simulation.md#the-log): a whole run from its seed and log, without a screen.
import { decodeLog } from './log';
import { step } from './step';
import { createWorld, RULES_VERSION, type World, type WorldOptions } from './world';

export interface RunOptions extends WorldOptions {
  /** What `encodeLog` wrote. */
  readonly log: string;
  /** Called after every step, while its events can be read. It must not write the world. */
  readonly onStep?: (world: World) => void;
}

/**
 * Replays a log to its end, or to the end of the run if that comes first, and returns the world there.
 * Throws on a bad log, and on one played by other rules: it would give another run.
 */
export function run({ log, onStep, ...options }: RunOptions): World {
  const { rules, frames } = decodeLog(log);
  if (rules !== RULES_VERSION)
    throw new Error(`run: the log was played by rules ${rules}, these are rules ${RULES_VERSION}`);
  const world = createWorld(options);
  for (const frame of frames) {
    if (world.ended !== null) break;
    step(world, frame);
    onStep?.(world);
  }
  return world;
}
