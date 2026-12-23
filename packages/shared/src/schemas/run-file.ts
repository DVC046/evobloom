// A recorded run as a file (docs/systems/testing.md#a-recorded-run): what the dev panel saves and `pnpm play` replays.
// A change of shape raises RUN_FILE_VERSION; the rules' version is in the log.
import { z } from 'zod';

export const RUN_FILE_VERSION = 1;

export const RunFile = z
  .object({
    version: z.literal(RUN_FILE_VERSION),
    /** The name of the map it was played on. */
    sample: z.string().regex(/^[a-z0-9_]{1,64}$/),
    seed: z.int().min(0).max(0xffffffff),
    /** What game-core's `encodeLog` wrote; `decodeLog` checks it. */
    log: z.string(),
    /** The step and the world's hash the log led to, where it was played. */
    step: z.int().nonnegative(),
    hash: z.string().regex(/^[0-9a-f]{16}$/),
  })
  .strict();
export type RunFile = z.infer<typeof RunFile>;
