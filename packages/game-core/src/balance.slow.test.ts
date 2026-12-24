// The balance as scripted players find it (docs/systems/balance.md): bands round what was measured on the real
// data. A band that breaks is a question, not a bug: was the change meant to do this? Then measure again and move it.
import { MUTATIONS } from '@eb/game-data';
import { expect, it } from 'vitest';
import { BANDS, MOST_STEPS, measure, outside } from './players/bands';
import { playRun } from './players/play';
import { createPlayer, PROFILES, type ProfileName } from './players/player';
import { CONTENT, poolOf } from './players/real';
import { createWorld } from './world';

const SEEDS = 200;
const TIMEOUT = 600_000;
const unlocked = MUTATIONS.map((m) => m.id);

it.each(Object.keys(PROFILES) as ProfileName[])(
  'a %s player stays in its bands, all six unlocked',
  (name) => {
    const measured = measure(
      Array.from({ length: SEEDS }, (_, i) =>
        playRun(createWorld({ map: poolOf(i + 1), content: CONTENT, seed: i + 1, start: { unlocked } }), {
          player: createPlayer(PROFILES[name], i + 1),
          most: MOST_STEPS,
        }),
      ),
    );
    expect(outside(measured, BANDS[name]), JSON.stringify(measured)).toEqual([]);
    // Every run ends by itself: none is left at `MOST_STEPS`.
    expect(measured.won + measured.died).toBeCloseTo(1, 9);
    // No choice is a formality: whatever is unlocked gets shown.
    for (const id of unlocked) expect(measured.shown[id] ?? 0).toBeGreaterThan(0);
  },
  TIMEOUT,
);
