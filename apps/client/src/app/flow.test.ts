import { describe, expect, it } from 'vitest';
import { initialScreen, useFlow } from './flow';

describe('the flow', () => {
  it('opens on the title, and on a development screen only in development', () => {
    expect(initialScreen('', true)).toBe('title');
    expect(initialScreen('?gallery', true)).toBe('gallery');
    expect(initialScreen('?gallery', false)).toBe('title');
    expect(initialScreen('?field=3', true)).toBe('field');
    expect(initialScreen('?field', false)).toBe('title');
    expect(initialScreen('?input=follow', true)).toBe('input');
    expect(initialScreen('?creatures=3&rank=2', true)).toBe('creatures');
    expect(initialScreen('?watch', true)).toBe('watch');
    expect(initialScreen('?watch', false)).toBe('title');
    expect(initialScreen('?input', false)).toBe('title');
    expect(initialScreen('?play=first_pool', true)).toBe('run');
    expect(initialScreen('?play', false)).toBe('title');
    expect(initialScreen('?lang=qps&gl=webgl2', true)).toBe('title');
  });

  it('counts the runs it opens, a restart too, and keeps the last result', () => {
    const { play, finish } = useFlow.getState();
    const from = useFlow.getState().runs;
    play();
    play();
    expect(useFlow.getState()).toMatchObject({ screen: 'run', runs: from + 2 });
    const result = {
      outcome: 'quit',
      steps: 60,
      sizeClass: 1,
      mutations: [],
      killedBy: null,
      energy: 0,
      objective: { done: 0, of: 3 },
      discoveries: [],
      insight: { gained: 0, total: 0, next: null },
      species: null,
    } as const;
    finish(result);
    expect(useFlow.getState()).toMatchObject({ screen: 'result', runs: from + 2, result });
  });
});
