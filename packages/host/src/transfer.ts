// The profile as a file (docs/systems/host.md#export-and-import): what `exportProfile` writes and `importProfile` reads.
// The check finds a file cut short or edited by hand; it is no protection against somebody who means to cheat.
import { hashString } from '@eb/shared';
import type { Profile } from '@eb/shared/schemas/profile';
import { migrate } from './migrate';
import type { Refusal } from './ops';

const KIND = 'evobloom-profile';

const checkOf = (profile: unknown) => hashString(JSON.stringify(profile)).toString(16).padStart(8, '0');

export function toFile(profile: Profile): string {
  return `${JSON.stringify({ kind: KIND, check: checkOf(profile), profile })}\n`;
}

/** The profile of a file, migrated to today's version, or why it is refused. */
export function fromFile(text: string): Profile | Refusal {
  let file: { kind?: unknown; check?: unknown; profile?: unknown } | null;
  try {
    file = JSON.parse(text);
  } catch {
    return 'not_a_profile';
  }
  if (file?.kind !== KIND || !file.profile) return 'not_a_profile';
  if (file.check !== checkOf(file.profile)) return 'tampered';
  const migrated = migrate(file.profile);
  return migrated.ok ? migrated.profile : migrated.why;
}
