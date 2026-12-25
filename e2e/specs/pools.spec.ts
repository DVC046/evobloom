// Every run opens the pool of its seed (docs/systems/worldgen.md#from-a-seed): two seeds are two pools on
// screen, each within the frame's budget, and a run on one leads to the same world in Node.
import { replay } from '../fixtures/replay';
import { expect, test } from '../fixtures/test';

test('two seeds open two pools within the budget, and a run on one replays in Node', async ({
  game,
  shot,
}) => {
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

test('two visits that name no seed open two pools, and a run on a drawn seed replays in Node', async ({
  page,
  game,
}) => {
  // A profile that has played: a new one's first run is always on the gentle seed (lessons.spec.ts).
  await game.open();
  await page.evaluate(() => {
    const copy = JSON.parse(localStorage.getItem('eb.profile') ?? 'null');
    copy.rev += 1;
    copy.profile.counted = ['1:1'];
    localStorage.setItem('eb.profile', JSON.stringify(copy));
  });
  const visits = [];
  for (let visit = 0; visit < 2; visit++) {
    await game.open({ query: 'play' });
    await expect
      .poll(async () => (await game.state().catch(() => null))?.step ?? 0, { timeout: 30_000 })
      .toBeGreaterThan(30);
    visits.push(await game.state());
  }
  const [one, other] = visits;
  expect(one?.seed).not.toBe(other?.seed);
  expect(one?.hash).not.toBe(other?.hash);
  const played = { ...(await game.log()), sample: 'seeded' };
  expect(played.seed).toBe(other?.seed);
  expect(replay(played)).toEqual({ step: played.step, hash: played.hash });
});

// The look of the pool (M5.B2): five seeds as they open, for the eye, side by side before and after a pass on light
// and colour. `pnpm e2e pools -g "look" --all` shoots them on every screen.
test('five seeds show the look of the pool', async ({ game, shot }) => {
  for (const seed of [3, 8, 21, 55, 144]) {
    await game.play('seeded', seed);
    const { calls, budget } = await game.renderer();
    expect(calls).toBeLessThanOrEqual(budget);
    await shot(`pools-look-${seed}`);
  }
});
