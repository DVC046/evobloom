import { hashWorld, run } from '@eb/game-core';
import { RunFile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../game/samples';
import { Session, STEP_SECONDS } from '../game/session';
import { InputState } from '../input/state';
import { fileName, KEPT, keepRun, keptRuns, runFileOf } from './recorder';

const map = sampleMap('first_pool');
const content = sampleContent();

function played(seed: number, steps: number): Session {
  const session = new Session({ map, content, seed }, new InputState('keys'));
  session.input.press('KeyD');
  for (let i = 0; i < steps; i++) session.advance(STEP_SECONDS, () => null);
  return session;
}

describe('the run recorder', () => {
  it('makes a file that reads back and replays to its hash', () => {
    const file = RunFile.parse(JSON.parse(JSON.stringify(runFileOf(played(7, 200), 'first_pool'))));
    const world = run({ map, content, seed: file.seed, log: file.log });
    expect([world.step, hashWorld(world)]).toEqual([200, file.hash]);
    expect(fileName(file)).toBe('evobloom-first_pool-7-200.json');
  });

  it('keeps the last runs, the newest first, and none that never stepped', () => {
    for (let seed = 1; seed <= KEPT + 2; seed++) keepRun(played(seed, seed), 'first_pool');
    keepRun(played(99, 0), 'first_pool');
    expect(keptRuns().map((r) => r.seed)).toEqual([7, 6, 5, 4, 3]);
  });
});
