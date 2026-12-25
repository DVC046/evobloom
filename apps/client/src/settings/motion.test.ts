import { expect, it } from 'vitest';
import { isReduced } from './motion';

it('motion is reduced by the player or by the device, and never against the device', () => {
  expect(isReduced('device', false)).toBe(false);
  expect(isReduced('device', true)).toBe(true);
  expect(isReduced('reduced', false)).toBe(true);
  expect(isReduced('reduced', true)).toBe(true);
});
