// The migration chain: a saved document of any older version becomes today's profile, one version at a
// time. A migration is never edited once released.
import { PROFILE_VERSION, Profile } from '@eb/shared/schemas/profile';

type Doc = Record<string, unknown>;

/** `MIGRATIONS[n]` takes a document of version n to version n + 1. */
const MIGRATIONS: Record<number, (old: Doc) => Doc> = {
  // Version 0: before the host, only the settings were kept, on their own (`eb.settings`).
  0: (old) => ({ version: 1, settings: old.settings ?? {}, archive: { discovered: [] }, insight: 0 }),
  // Version 1 kept neither research nor species.
  1: (old) => ({
    ...old,
    version: 2,
    research: [],
    adaptation: null,
    species: [],
    favourite: null,
    counted: [],
  }),
  // Version 2 kept no lessons: a player who has run before learns them again, as they come.
  2: (old) => ({ ...old, version: 3, lessons: [] }),
};

export type Migrated = { ok: true; profile: Profile; from: number } | { ok: false; why: 'corrupt' | 'newer' };

export function migrate(value: unknown): Migrated {
  if (value === null || typeof value !== 'object') return { ok: false, why: 'corrupt' };
  let doc = value as Doc;
  const from = doc.version;
  if (typeof from !== 'number' || !Number.isInteger(from) || from < 0) return { ok: false, why: 'corrupt' };
  if (from > PROFILE_VERSION) return { ok: false, why: 'newer' };
  try {
    for (let version = from; version < PROFILE_VERSION; version++) {
      const next = MIGRATIONS[version];
      if (!next) return { ok: false, why: 'corrupt' };
      doc = next(doc);
    }
  } catch {
    return { ok: false, why: 'corrupt' };
  }
  const parsed = Profile.safeParse(doc);
  return parsed.success ? { ok: true, profile: parsed.data, from } : { ok: false, why: 'corrupt' };
}
