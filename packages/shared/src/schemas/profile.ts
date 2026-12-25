// What lasts between runs (docs/systems/host.md, ADR 0023): one document with a version number. A change
// of shape raises PROFILE_VERSION and adds a migration in packages/host/src/migrate.ts, with its test.
import { z } from 'zod';
import { ContentId } from './common';
import { Species } from './species';

export const PROFILE_VERSION = 3;

/** A volume in percent. */
const Volume = z.int().min(0).max(100);

/**
 * The player's settings. A field that cannot be read, or is not there yet, falls back alone: it never condemns
 * the archive, and a new setting needs no new version.
 */
export const Settings = z.object({
  /** A locale code; null follows the device. */
  language: z
    .string()
    .regex(/^[a-z]{2,3}(-[A-Z]{2})?$/)
    .nullable()
    .catch(null),
  music: Volume.catch(70),
  effects: Volume.catch(80),
  /** Silences everything and keeps the volumes. */
  muted: z.boolean().catch(false),
  /** `auto` gives way when frames run long; the others are fixed. */
  quality: z.enum(['auto', 'high', 'low']).catch('auto'),
  motion: z.enum(['device', 'reduced']).catch('device'),
  textSize: z.enum(['normal', 'large', 'largest']).catch('normal'),
  /** Patterns beside the colours that mean something. */
  patterns: z.boolean().catch(false),
  /** What a thumb does: a stick where it lands, the creature swims to it, or a stick fixed in a lower corner. */
  touch: z.enum(['stick', 'follow', 'fixed']).catch('stick'),
  /** How far a thumb goes on the stick for full speed, and how big the stick is drawn. */
  stickSize: z.enum(['small', 'normal', 'large']).catch('normal'),
  /** The fixed stick in the lower left corner rather than the right. */
  leftHanded: z.boolean().catch(false),
  /** A short buzz when hurt and when a mutation grows, where the device can. */
  vibration: z.boolean().catch(true),
  /** Playtest metrics sent (schemas/metrics.ts): off until the player turns them on. */
  metrics: z.boolean().catch(false),
});
export type Settings = z.infer<typeof Settings>;

/** Every field's fallback. */
export const DEFAULT_SETTINGS: Settings = Settings.parse({});

/** The Genetic Archive (docs/game/08-discovery.md#the-genetic-archive). */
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
  /** The ids of the research nodes bought, in that order. */
  research: z.array(ContentId),
  /** The mutation each run starts with once the research allows one; null starts bare. */
  adaptation: ContentId.nullable(),
  /** The species recorded, the oldest first. */
  species: z.array(Species),
  /** The id of the species the main screen shows, or null. */
  favourite: ContentId.nullable(),
  /** The marks of the last runs counted, the latest last: a run is counted once (packages/host/src/ops.ts). */
  counted: z.array(z.string()),
  /** The ids of the lessons done (or skipped), in that order: none comes back (packages/game-core/src/lessons.ts). */
  lessons: z.array(ContentId),
});
export type Profile = z.infer<typeof Profile>;

export function newProfile(): Profile {
  return {
    version: PROFILE_VERSION,
    settings: { ...DEFAULT_SETTINGS },
    archive: { discovered: [] },
    insight: 0,
    research: [],
    adaptation: null,
    species: [],
    favourite: null,
    counted: [],
    lessons: [],
  };
}
