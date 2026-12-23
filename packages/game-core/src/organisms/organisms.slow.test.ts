import { expect, it } from 'vitest';
import { play } from './random-pool';

it('500 random runs of a minute end without a stuck organism or one beyond its territory', () => {
  const seen = { bites: 0, hunted: 0 };
  for (let seed = 1_000; seed < 1_500; seed++) play(seed, 3_600, seen);
  expect(seen.bites).toBeGreaterThan(500);
  expect(seen.hunted).toBeGreaterThan(50);
}, 300_000);
