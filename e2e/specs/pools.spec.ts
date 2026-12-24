// Every run opens the pool of its seed (docs/systems/worldgen.md#from-a-seed): two seeds are two pools on
// screen, each within the frame's budget, and a run on one leads to the same world in Node.
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

test('two seeds open two pools within the budget, and a run on one replays in Node', async ({
  game,
  shot,
}) => {
  test.setTimeout(180_000);
  const places = [];
  for (const seed of [1, 2]) {
    const { map } = await game.play('seeded', seed);
    expect(map).toMatchObject({ width: 64, height: 48 });
    places.push([map.start, map.goal]);
    const { calls, budget } = await game.renderer();
    expect(calls).toBeLessThanOrEqual(budget);
    await shot(`pools-seed-${seed}`);
  }
  expect(places[0]).not.toEqual(places[1]);

  // Its first bites lead it away from the start; what it meets there is part of the run.
  await game.feedUntil((run) => (run.events.fed ?? 0) >= 3);
  await shot('pools-fed');
  const played = await game.log();
  expect(played).toMatchObject({ sample: 'seeded', seed: 2 });
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});
