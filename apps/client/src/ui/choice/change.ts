// What a card changes, in one line (docs/game/13-ui-ux.md#the-mutation-choice): the number of its rank's first
// effect, with the rank before it when it ranks up, and the synergies it would open. Read from the data by kind:
// no content id here (ADR 0013).
import { type Grown, newlyOn, type World } from '@eb/game-core';
import type { Effect } from '@eb/shared/schemas';
import { signed } from '../kit/format';

const STEPS_A_SECOND = 60;

/** A share above or below the whole, as "+12%". */
const share = (mul: number) => `${signed(Math.round((mul - 1) * 100))}%`;
/** At most one decimal, and none when it is whole. */
const short = (n: number) => String(Math.round(n * 10) / 10);

/** The text key of an effect's line and its number; null for a kind the card does not tell. */
function told(effect: Effect): { key: string; value: string } | null {
  switch (effect.kind) {
    case 'stat':
      return {
        key: `ui.change.stat.${effect.stat}`,
        value: effect.add !== 0 ? signed(Math.round(effect.add * 10) / 10) : share(effect.mul),
      };
    case 'burst_on_turn':
      return { key: 'ui.change.burst_on_turn', value: `×${short(effect.boost)}` };
    case 'magnet':
      return { key: 'ui.change.magnet', value: short(effect.radius) };
    case 'regen':
      return { key: 'ui.change.regen', value: short((effect.amount * STEPS_A_SECOND) / effect.every) };
    case 'pulse':
      return { key: 'ui.change.pulse', value: String(effect.damage) };
    case 'camouflage':
      return { key: 'ui.change.camouflage', value: share(effect.detection) };
    default:
      return null;
  }
}

/** The line of a card: its key and the value to put in it ("+12%", or "+12% → +20%" for a rank up). */
export function changeOf({ mutation, rank }: Grown): { key: string; value: string } | null {
  const now = mutation.ranks[rank - 1]?.[0];
  const line = now && told(now);
  if (!line) return null;
  const before = rank > 1 ? mutation.ranks[rank - 2]?.[0] : undefined;
  const was = before && before.kind === now.kind && told(before);
  return was && was.key === line.key ? { key: line.key, value: `${was.value} → ${line.value}` } : line;
}

/** The name keys of the synergies each card would open, the hidden ones left out: they are found, not offered. */
export function opensOf(world: World, offer: readonly Grown[]): string[][] {
  return offer.map(({ mutation }) =>
    newlyOn(world, mutation)
      .filter((s) => !s.hidden)
      .map((s) => s.name),
  );
}
