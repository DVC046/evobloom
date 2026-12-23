// What lasts between runs (docs/systems/host.md, ADR 0023): one document with a version number. A change
// of shape raises PROFILE_VERSION and adds a migration in packages/host/src/migrate.ts, with its test.
import { z } from 'zod';
import { ContentId } from './common';

export const PROFILE_VERSION = 1;

/** The player's settings. A field that cannot be read falls back alone: it never condemns the archive. */
export const Settings = z.object({
  /** A locale code; null follows the device. */
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
    .nullable()
    .catch(null),
});
export type Settings = z.infer<typeof Settings>;

export const DEFAULT_SETTINGS: Settings = { language: null };

/** The Genetic Archive: empty until card M4.D1 fills it. */
export const Archive = z.object({
  /** The content ids discovered so far. */
  discovered: z.array(ContentId),
});
export type Archive = z.infer<typeof Archive>;

export const Profile = z.object({
  version: z.literal(PROFILE_VERSION),
  settings: Settings,
  archive: Archive,
  /** The research currency (ADR 0021). */
  insight: z.int().nonnegative(),
});
export type Profile = z.infer<typeof Profile>;

export function newProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    archive: { discovered: [] },
    insight: 0,
  };
}
