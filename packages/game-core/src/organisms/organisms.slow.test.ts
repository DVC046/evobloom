import { expect, it } from 'vitest';
import { play, type Seen } from './random-pool';

it('1,000 random runs of a minute end without a stuck organism or one beyond its territory', () => {
  const seen: Seen = { bites: 0, hunted: 0, eaten: 0, born: 0 };
  // Every second one with all the kinds there are.
  for (let seed = 1_000; seed < 2_000; seed++) play(seed, 3_600, seen, seed % 2 === 0);
  expect(seen.bites).toBeGreaterThan(500);
  expect(seen.hunted).toBeGreaterThan(50);
  expect(seen.eaten).toBeGreaterThan(500);
  expect(seen.born).toBeGreaterThan(500);
}, 1_800_000);
