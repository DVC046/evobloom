// What the results screen works out for itself: the clock, the counting up, a name the player typed.
import { uniqueName } from '@eb/shared/rules/species';
import { MAX_SPECIES_NAME } from '@eb/shared/schemas';

const STEPS_PER_SECOND = 60;

/** Minutes and two-digit seconds of `steps`, rounded down. */
export function clockOf(steps: number): { minutes: number; seconds: string } {
  const whole = Math.floor(steps / STEPS_PER_SECOND);
  return { minutes: Math.floor(whole / 60), seconds: String(whole % 60).padStart(2, '0') };
}

/** How long the Insight counts up, in ms. */
export const COUNT_MS = 900;

/** What a count up to `to` shows after `ms`: quick at first, `to` itself from `COUNT_MS` on. */
export function countAt(to: number, ms: number): number {
  const share = Math.min(1, Math.max(0, ms / COUNT_MS));
  return Math.round(to * (1 - (1 - share) ** 2));
}

/** The name a species gets from what was typed: `now` when that is empty, with a numeral when another has it. */
export function nameFrom(typed: string, now: string, others: readonly string[]): string {
  const name = typed.replace(/\s+/g, ' ').trim().slice(0, MAX_SPECIES_NAME).trimEnd();
  return name === '' || name === now ? now : uniqueName(name, others);
}
