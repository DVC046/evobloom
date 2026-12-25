// The balance as scripted players find it (docs/systems/balance.md): bands round what was measured on the real
// data. A band that breaks is a question, not a bug: was the change meant to do this? Then measure again and move it.
import { MUTATIONS, OBJECTIVES } from '@eb/game-data';
import { expect, it } from 'vitest';
import {
  BANDS,
  CHOICE_SHARE,
  choiceShares,
  MOST_STEPS,
  measure,
  outside,
  SYNERGY_EDGE,
  synergyEdges,
} from './players/bands';
import { playRun } from './players/play';
import { createPlayer, PROFILES, type ProfileName } from './players/player';
import { CONTENT, FULL, poolOf } from './players/real';
import { createWorld } from './world';

const SEEDS = 200;
const TIMEOUT = 600_000;
const unlocked = MUTATIONS.map((m) => m.id);
const steps = OBJECTIVES[0]?.steps.length ?? 0;

it.each(Object.keys(PROFILES) as ProfileName[])(
  'a %s player stays in its bands, all six unlocked',
  (name) => {
    const measured = measure(
      Array.from({ length: SEEDS }, (_, i) =>
        playRun(createWorld({ map: poolOf(i + 1), content: CONTENT, seed: i + 1, start: FULL }), {
          player: createPlayer(PROFILES[name], i + 1),
          most: MOST_STEPS,
        }),
      ),
    );
    const report = JSON.stringify(measured);
    expect(outside(measured, BANDS[name]), report).toEqual([]);
    // Every run ends by itself: none is left at `MOST_STEPS`.
    expect(measured.won + measured.died).toBeCloseTo(1, 9);
    // No choice is a formality: whatever is unlocked gets shown.
    for (const id of unlocked) expect(measured.shown[id] ?? 0, id).toBeGreaterThan(0);
    // No synergy wins much more often than the player does without it.
    for (const [id, edge] of Object.entries(synergyEdges(measured)))
      expect(edge, `${id}: ${report}`).toBeLessThanOrEqual(SYNERGY_EDGE);
    // Every step of the objective is the current one in most runs: none passes the moment it comes up.
    for (let i = 0; i < steps; i++)
      expect(measured.stepShown[i] ?? 0, `step ${i}`).toBeGreaterThan(SEEDS * 0.9);
    // Only a player that takes any card measures the offer: each mutation a fair share of its choices.
    if (PROFILES[name].likes !== null) return;
    for (const [id, share] of Object.entries(choiceShares(measured, unlocked))) {
      expect(share, id).toBeGreaterThanOrEqual(CHOICE_SHARE[0]);
      expect(share, id).toBeLessThanOrEqual(CHOICE_SHARE[1]);
    }
  },
  TIMEOUT,
);
