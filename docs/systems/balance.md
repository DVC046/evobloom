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
| cautious | 29 / 43 / 73 | 200 · 0 | 3 | 3 | 100 % |
| greedy | 34 / 53 / 73 | 200 · 0 | 5 | 5 | 100 % |
| random | 34 / 59 / 103 | 200 · 0 | 3 | 3 | 94 % |

On the first pool, until M3.D3, the medians were 23, 33 and 39 s and 97, 87.5 and 73.5 % were unhurt for 20 s. Likely why: longer ways, and no hunter's den by the start.

**The runs are shorter than the design's 1–3 minutes.** The choice of mutations does not set their length: with the
start pool's four alone the medians were, on the first pool, 24, 31 and 51 s. Asking for 140 energy and five evolutions instead of 40 and two gave 68, 63 and
125 s, but shut some of the largest creatures in; since growth waits for a way out (M3.A8) no such run is left unended
(`creature/way-out.slow.test.ts`), and the table above is the same with the rule. M3.A7 owns the length.

## What a mutation is worth

`players/hunted.slow.test.ts`: two minutes as small prey that never grows, greedy, 80 seeds. Hits are a minute, missing is the mean health lost.

| With | Died | Hits | Missing |
| ---- | ---- | ---- | ------- |
| nothing | 12.5 % | 1.18 | 20.8 |
| Regenerative Cells I / II / III | 0 % | 1.19 | 4.6 / 2.4 / 1.6 |
| Living Fortress, off → on | 0 % | 1.19 | 3.2 → 2.5 |
| Arc Wake, off → on | 8.8 → 5 % | 0.91 → 0.65 | 19.3 → 16.6 |
| Silent Grazer, off → on | 13.8 → 7.5 % | 1.11 → 0.80 | 21.9 → 17.6 |

Overcharge does nothing here: the first pool has no crystal.

What was tuned (M2.A5, 200 seeds): Regenerative Cells healed 2 / 3 / 4 a time, now 1 / 2 / 3. Rank I alone left a hunted greedy player 2.9
health short on average, against 22.5 with nothing, so ranks II and III (2.0, 1.5) had little to add; now it is 5.0 / 2.6 / 1.7. It still saves
nearly every creature. Arc Wake stays as first guessed: a run's 66 charges hit 6.5 followers and hits fall by 23 %. At 10 damage they fell by
36 %, at 15 by 46 %, but then two charges kill a small hunter, and it is meant to hurt a follower, not to kill it. Who never turns from a
hunter (random) gains nothing from it at any of these numbers.

Both tests take about 5 minutes on a busy machine (13 before the search for ways ended early, M2.D1): `pnpm -F @eb/game-core exec vitest run --mode slow src/balance src/players`.
