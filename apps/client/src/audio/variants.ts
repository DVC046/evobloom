// Every way a cue may sound, for the gallery and the spec that measures them.
import { type CueSound, EventKind, Family, MAX_SIZE_CLASS } from '@eb/shared/schemas';
import type { CueAbout } from './plan';

/** One for each family or event's kind, the smallest and the largest creature, or the one it has. */
export function variantsOf({ by }: CueSound): { name: string; about: CueAbout }[] {
  if (by?.kind === 'family') return Family.options.map((family) => ({ name: family, about: { family } }));
  if (by?.kind === 'event_kind')
    return EventKind.options.map((eventKind) => ({ name: eventKind, about: { eventKind } }));
  if (by?.kind === 'size_class')
    return [0, MAX_SIZE_CLASS].map((sizeClass) => ({ name: String(sizeClass), about: { sizeClass } }));
  return [{ name: '', about: {} }];
}
