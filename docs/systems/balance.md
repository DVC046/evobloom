# Balance

What scripted players find on the real data (`packages/game-core/src/players`). Tune the data, look with
`pnpm balance`, run the two slow tests, write the new numbers here.

## The players

`players/`: `createPlayer(PROFILES[name], seed)` is a source of frames like a device; it reads the world and never writes it. `playRun(world,
{ player, most })` plays to the end and counts. They find their way over points a quarter of a cell apart, as worldgen's reach does.

| Player | Swims | Danger | Takes |
| ------ | ----- | ------ | ----- |
| cautious | for the nearest food away from hunters, then straight to the goal | keeps 3 u off, dodges 12 steps into a warning | defence first |
| greedy | for the nearest food, also when the goal is open | dodges 24 steps into a warning | absorption first |
| random | anywhere, then to the goal | none | any card |

## The runner

`pnpm balance [--player cautious|greedy|random] [--seeds 200]` (`tools/scripts/balance.mjs`) plays seeds 1 to n with all six unlocked, in a
worker thread per core but one. For each player it prints the bands (`players/bands.ts`, which the slow test holds too; ✖ marks a broken one,
the exit code stays 0), and by mutation the pick rate (taken of the cards shown) and the wins of the runs that had it. `.logs/balance.csv`
gets a row for every run. 600 runs on pools by seed took 60 s on a busy six-core desktop.

## Whole runs

`balance.slow.test.ts` holds the bands; 200 seeds each, every seed its own pool (`poolOf`), all six unlocked, 2026-12-24:

| Player | Seconds at 5 / 50 / 95 % | Won · died | Mutations, median | Size, median | Unhurt for 20 s |
| ------ | ------------------------ | ---------- | ----------------- | ------------ | --------------- |
| cautious | 50 / 76 / 121 | 200 · 0 | 5 | 4 | 100 % |
| greedy | 42 / 65 / 102 | 200 · 0 | 6 | 5 | 100 % |
| random | 65 / 113 / 194 | 199 · 1 | 5 | 4 | 93.5 % |

Every run ended by itself; the slow test holds that too.

**The objective sets the length** (M3.A7): 100 energy and three evolutions, by default; the director decides at M3.G1. With 40 and
two the medians were 43, 53 and 59 s (23, 33 and 39 s on the first pool). Energy is what counts: 100 of it brings the fifth offer, so the
step of three evolutions is always done when it comes up (M5.A2). Growth waits for a way out (M3.A8), so a long run is not shut in.

## What a mutation is worth

`players/hunted.slow.test.ts`: two minutes as small prey that never grows, greedy, 80 seeds. Hits are a minute, missing is the mean health lost.
Measured again 2026-12-24 (M3.A7, whose objective this test does not use).

| With | Died | Hits | Missing |
| ---- | ---- | ---- | ------- |
| nothing | 17.5 % | 1.19 | 24.3 |
| Regenerative Cells I / II / III | 1.3 / 0 / 0 % | 1.20 | 6.3 / 3.3 / 2.1 |
| Living Fortress, off → on | 0 % | 1.20 | 4.7 → 3.7 |
| Arc Wake, off → on | 6.3 → 6.3 % | 0.83 → 0.68 | 16.2 → 14.9 |
| Silent Grazer, off → on | 10 → 8.8 % | 0.98 → 0.76 | 22.3 → 18.1 |

Overcharge does nothing here: the first pool has no crystal.

What was tuned (M2.A5, 200 seeds): Regenerative Cells healed 2 / 3 / 4 a time, now 1 / 2 / 3. Rank I alone left a hunted greedy player 2.9
health short on average, against 22.5 with nothing, so ranks II and III (2.0, 1.5) had little to add; now it is 5.0 / 2.6 / 1.7. It still saves
nearly every creature. Arc Wake stays as first guessed: a run's 66 charges hit 6.5 followers and hits fall by 23 %. At 10 damage they fell by
36 %, at 15 by 46 %, but then two charges kill a small hunter, and it is meant to hurt a follower, not to kill it. Who never turns from a
hunter (random) gains nothing from it at any of these numbers.

Both tests took 19 minutes beside an e2e run (M3.A7; 5 before the runs grew longer): `pnpm -F @eb/game-core exec vitest run --mode slow src/balance src/players`.
