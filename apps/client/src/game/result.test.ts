import { describe, expect, it } from 'vitest';
import { InputState } from '../input/state';
import { resultOf } from './result';
import { sampleContent, sampleMap } from './samples';
import { Session } from './session';

describe('the result', () => {
  it('is null while the run goes on, then the summary with the names’ keys', () => {
    const session = new Session(
      { map: sampleMap('first_pool', 1), content: sampleContent(), seed: 1 },
      new InputState('keys'),
    );
    for (let i = 0; i < 90; i++) session.advance(1 / 60, () => null);
    expect(resultOf(session)).toBeNull();
    session.quit();
    expect(resultOf(session)).toEqual({
      outcome: 'quit',
      steps: session.world.step,
      sizeClass: 1,
      mutations: [],
      killedBy: null,
    });
  });
});
