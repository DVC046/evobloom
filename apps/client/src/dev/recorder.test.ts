import { hashWorld, run } from '@eb/game-core';
import { RunFile } from '@eb/shared/schemas';
import { describe, expect, it } from 'vitest';
import { sampleContent, sampleMap } from '../game/samples';
import { Session, STEP_SECONDS } from '../game/session';
import { InputState } from '../input/state';
import { fileName, KEPT, keepRun, keptRuns, runFileOf } from './recorder';

const map = sampleMap('first_pool', 1);
const content = sampleContent();
const research = content.mutations.filter((m) => m.unlock === 'research').map((m) => m.id);

function played(seed: number, steps: number, unlocked: string[] = [], gentle = false): Session {
  const session = new Session(
    { map, content, seed, start: { unlocked, rerolls: 1, deepRanks: true, gentle } },
    new InputState('keys'),
  );
  session.input.press('KeyD');
  for (let i = 0; i < steps; i++) session.advance(STEP_SECONDS, () => null);
  return session;
}

describe('the run recorder', () => {
  it('makes a file that reads back and replays to its hash', () => {
    const file = RunFile.parse(JSON.parse(JSON.stringify(runFileOf(played(7, 200, research), 'first_pool'))));
    expect(file.start).toEqual({
      body: content.bodies[0]?.id,
      unlocked: research,
      rerolls: 1,
      deepRanks: true,
      gentle: false,
    });
    const { adaptation: _, ...start } = file.start;
    const world = run({ map, content, seed: file.seed, start, log: file.log });
    expect([world.step, hashWorld(world)]).toEqual([200, file.hash]);
    expect(fileName(file)).toBe('evobloom-first_pool-7-200.json');
  });

  it('saves a gentle first run, which replays to its hash and not as a plain one', () => {
    const file = RunFile.parse(JSON.parse(JSON.stringify(runFileOf(played(7, 300, [], true), 'first_pool'))));
    expect(file.start.gentle).toBe(true);
    const { adaptation: _, ...start } = file.start;
    const world = run({ map, content, seed: file.seed, start, log: file.log });
    expect([world.step, hashWorld(world)]).toEqual([300, file.hash]);
    const plain = run({ map, content, seed: file.seed, start: { ...start, gentle: false }, log: file.log });
    expect(hashWorld(plain)).not.toBe(file.hash);
  });

  it('keeps the last runs, the newest first, and none that never stepped', () => {
    for (let seed = 1; seed <= KEPT + 2; seed++) keepRun(played(seed, seed), 'first_pool');
    keepRun(played(99, 0), 'first_pool');
    expect(keptRuns().map((r) => r.seed)).toEqual([7, 6, 5, 4, 3]);
  });
});
