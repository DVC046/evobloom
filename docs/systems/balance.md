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

`pnpm balance [--player cautious|greedy|random] [--seeds 200]` (`tools/scripts/balance.mjs`) plays seeds 1 to n with all six unlocked and
deep ranks (`FULL`), and again without deep ranks (the last column; no bands), in a worker thread per core but one. For each player it prints the bands (`players/bands.ts`, which the slow test holds too; ✖ marks a broken one,
the exit code stays 0), and by mutation the pick rate (taken of the cards shown) and the wins of the runs that had it. `.logs/balance.csv`
gets a row for every run. 1200 runs on pools by seed took 113 s on a six-core desktop.

## Whole runs

`balance.slow.test.ts` holds the bands; 200 seeds each, every seed its own pool (`poolOf`), all six unlocked, 2026-12-25 (M5.A2):

| Player | Seconds at 5 / 50 / 95 % | Won · died | Mutations, median | Size, median | Unhurt for 20 s |
| ------ | ------------------------ | ---------- | ----------------- | ------------ | --------------- |
| cautious | 52 / 87 / 136 | 200 · 0 | 5 | 4 | 99.5 % |
| greedy | 49 / 73 / 109 | 200 · 0 | 6 | 5 | 98 % |
| random | 66 / 109 / 176 | 197 · 3 | 5 | 4 | 79.5 % |

Every run ended by itself; the slow test holds that too. Measured again with every role in the pool (M3.A2) and the modules of M3.B1: the players who dodge
never swim into a spore drifter and leave its cloud once they see it swell, so the cautious one, which keeps its berth, takes 15 s more;
the random one walks into them (unhurt for 20 s: 93.5 % before).

With the events (M3.A3), 200 seeds each: medians 86, 72 and 108 s, every band held. Won: 200, 200 and 196; the random player's four deaths
are all by a Basic Predator, whom a migration brings. Overcharge turns on in 136 greedy runs.

**The pressure** (M3.A6, `pressure.ts`; the numbers in the biome's `pressure`): from 10 s to 90 s the pool's hunters refill toward their
max, and an event's cooldown falls to 40 % of its length at full pressure. 200 seeds each, all bands held; medians 86, 72 and 108 s,
as before. Deaths: 0, 0 and 2 of 200 (the random player's, both by a Basic Predator; 4 before). The pressure hardly moves the scripted
players, who dodge, so the pool still rarely wins against them: [the balance pass](#the-balance-pass-m5a2).

**The objective sets the length** (M3.A7): 100 energy, by default; the director decides at M3.G1. With 40 energy and two evolutions
the medians were 43, 53 and 59 s (23, 33 and 39 s on the first pool). Energy is what counts: 100 of it brings the fifth offer. Since M5.A2
the steps are 60 energy, then five evolutions: 60 lies between the third evolution and the fourth, so the second step always shows,
with two to go (the slow test: every step is the current one in 90 % of runs or more); the length is the same. Growth waits for a way out (M3.A8), so a long run is not shut in.

**Without Deep Ranks** (M4.A4, 200 seeds each, 2026-12-24) nothing moves: medians 87, 73 and 108 s (86, 72, 108 with), the same wins,
deaths, sizes and Insight. For the scripted players rank III is a wider choice, not strength; they never use the reroll.

## Insight\n
What a won run pays without new entries (`insightFor`, docs/game/09-progression.md#insight); the median's band is the design's 12–18 for every
player. The runner prints it and `balance.csv` has it by run. 200 seeds each, 2026-12-24, at 5 / 50 / 95 %:

| Player | Energy | 1 for 20 energy | 1 for 30 (built) |
| ------ | ------ | --------------- | ---------------- |
| cautious | 101 / 116 / 164 | 15 / 15 / 19 | 13 / 13 / 16 |
| greedy | 120 / 193 / 379 | 16 / 20 / 29 | 14 / 17 / 23 |
| random | 102 / 118 / 170 | 15 / 15 / 19 | 13 / 13 / 16 |

The greedy player eats on past the 100 it needs, so M4.G0's 1 for 20 paid it too much; 1 for 25 would leave its median on the edge (18).
**A first win** (M4.D1: all it met is new, 2 each; band 25–40, the median), 200 seeds each, 2026-12-24, at 5 / 50 / 95 %: cautious 27 / 33 / 40,
greedy 27 / 37 / 48, random 32 / 39 / 47. These players have all six mutations; a real first run has four, so it meets a little less.

## What a mutation is worth

`players/hunted.slow.test.ts`: two minutes as small prey that never grows, greedy, 80 seeds. Hits are a minute, missing is the mean health lost.
Hits count a hunter's bites only (spore clouds hurt too, and nothing here is against them). Measured again 2026-12-24 with every role in
the pool (M3.A2), whose drifters the player now swims round.

| With | Died | Hits | Missing |
| ---- | ---- | ---- | ------- |
| nothing | 5 % | 1.00 | 18.2 |
| Regenerative Cells I / II / III | 0 / 0 / 0 % | 1.01 | 3.7 / 2.0 / 1.4 |
| Living Fortress, off → on | 0 % | 1.01 | 2.5 → 2.0 |
| Arc Wake, off → on (1.2 u, 2026-12-25) | 5 → 3.8 % | 0.64 → 0.58 | 12.7 → 12.2 |
| Silent Grazer, off → on | 6.3 → 2.5 % | 0.77 → 0.52 | 13.6 → 11.5 |

Overcharge does nothing here: the first pool has no crystal.

What was tuned (M2.A5, 200 seeds): Regenerative Cells healed 2 / 3 / 4 a time, now 1 / 2 / 3. Rank I alone left a hunted greedy player 2.9
health short on average, against 22.5 with nothing, so ranks II and III (2.0, 1.5) had little to add; now it is 5.0 / 2.6 / 1.7. It still saves
nearly every creature. Arc Wake stays as first guessed: a run's 66 charges hit 6.5 followers and hits fall by 23 %. At 10 damage they fell by
36 %, at 15 by 46 %, but then two charges kill a small hunter, and it is meant to hurt a follower, not to kill it. Who never turns from a
hunter (random) gains nothing from it at any of these numbers. With every role in the pool fewer hunters reach a creature, and
bites fell by 6 % only, on the edge of the test's 5 %; M5.A2 widened the charge from 0.8 u to 1.2 u (damage as it was): 10 % fewer bites,
6.9 charges hit a run.

Both tests took 19 minutes beside an e2e run (M3.A7; 5 before the runs grew longer): `pnpm -F @eb/game-core exec vitest run --mode slow src/balance src/players`.

## The balance pass (M5.A2)

2026-12-25, 200 seeds each; the slow test (`balance.slow.test.ts`) holds the targets.

- **Picks.** The cautious and greedy players choose by family and never take some cards, so only the random one measures the offer.
  Before: each mutation 12–24 % of its choices but Electric Membrane, 7 % (a rare of the energy family, weighed 0.8). The biome's
  `familyWeights` are now energy 1.6 and the others 1 (mobility was 1.2): 11.2–22.5 %, the four synergies 71–83 runs each. Target 10–30 %.
- **Synergies.** No synergy wins more than 1.5× its player's average (`synergyEdges`): every player wins 98.5 % or more, so
  every edge is 0.99–1.00 and the target cannot break yet; it starts to tell builds apart once runs are lost.
- **The objective's second step** shows: above.
- **The pressure did not reach the cautious player**, and nothing in the data tried did without breaking the random player's band.
  The cautious player is warned by a biter within 4 u in 10 % of its runs, bitten in 1 %, never below 86 % health. Tried one at a time and
  together, then put back: more hunters and a second predator at full pressure (the pool's one predator den has no room for another),
  pressure full at 80 s, a faster small hunter (3.4) that chases longer, a faster predator (2.9–3.6), a bite of 40, a migration of three
  arriving from 30 s, a predator that sees 11 u and chases 10 s, a predator warning of 36 steps, a weaker Reinforced Membrane, a small
  hunter of size class 3. Cautious deaths stayed 0 of 200 (once 1); the random player's rose to 4.5–9 %. Two reasons: the cautious player
  keeps 3 u from every biter and leaves food any biter lies near, and **a creature of size 4 is hunted by nothing**: the Basic Predator is
  size class 4 and eats only what is smaller, though its radius (1.4 u) is larger than the creature's at size 4 (1.25 u). The cautious player is
  size 4 from 49 s (median), the greedy one from 36 s, so the second half of a run has no danger. A predator of class 5 bit the
  cautious player in 10 % of runs instead of 1 % and killed it once in 200, the random player 3 %. Whether careful people should die now
  and then, and so the predator's class, is the director's (M5.G1).
- **The random player is unhurt for 20 s in 79.5 % of runs** (93.5 % before M3.A2): it sees no danger and swims into the drifters'
  clouds, which swell first; the players who dodge are unhurt in 98–99.5 %. Left as it is.
, `src/fair.slow.test.ts`, 8.5 minutes): hurt in the first 20 s on 0.5 % of pools for the cautious
player, 2 % for the greedy, 20.5 % for the random one (its band is 0.7 calm; the card had guessed 94 %). The cautious player survived
its first minute on all 200; every size's way out is open from the start.
