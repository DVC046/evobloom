// The GameDriver swims the sample pool as its project plays, thumb or keys, and Node replays the log.
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

test('the first pool is crossed, and its log leads to the same world in Node', async ({
  game,
  shot,
  hasTouch,
}) => {
  // Under load (other projects' e2e on the same machine) the crossing took past a minute.
  test.setTimeout(150_000);
  const { map, seed } = await game.play('first_pool', 7);
  expect(seed).toBe(7);
  const { creature, device } = await game.swimTo(map.goal);
  expect(device).toBe(hasTouch ? 'touch' : 'keys');
  expect(Math.hypot(creature.x - map.goal.x - 0.5, creature.y - map.goal.y - 0.5)).toBeLessThanOrEqual(0.5);
  await shot('swim-goal');

  const played = await game.log();
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
  // The hash tells runs apart: another seed is another run.
  expect(replay({ ...played, seed: 8 }).hash).not.toBe(played.hash);
});
