import { createWorld } from '@eb/game-core';
import { newProfile } from '@eb/shared/schemas/profile';
import { expect, it } from 'vitest';
import { runOptions } from '../game/samples';
import { timeSteps } from './steps';

it('times the steps it takes, in batches of 100', () => {
  const world = createWorld(runOptions('?seed=3', 1, newProfile(), true));
  const { meanUs, dearestUs } = timeSteps(world, 2);
  expect(world.step).toBe(200);
  expect(dearestUs).toBeGreaterThanOrEqual(meanUs);
});
