# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M1.D3] `packages/game-core/src/cost.slow.test.ts` fails now and then on a busy machine: the 99th percentile of the living pool goes over
  62.5 µs, under rules 6 and 7 alike (M1.A5). In M1.A6 it failed in 3 of 9 runs under rules 8 and in none of 8 under rules 7, run in turn; the
  medians are equal, so no cause in the code was found, nor ruled out. Its limit needs a steadier measure than one run.
  At M0.G1 it failed in all 5 runs, the processor 70–90 % busy: medians 28–32 µs, no change to the simulation since M1.A6. M2.G0's run passed.
- [M2.D3] `pnpm e2e --all` (M2.G0): `run` "evolves twice" failed on the small project, `feedUntil` (e2e/fixtures/driver.ts) swam for a
  food at (8, 18) with no way for a radius of 0.7 and `wayTo` threw; both pass alone (`--repeat-each=2`). Flaky under load only.
- [M2.D3] `pnpm e2e --all` (M2.G0): `effects` failed on the small project with "GameDriver: no run on screen": after the death it waits
  for the effects to end, then reads the log, by when the result (1.6 s) may have taken the run away. Flaky under load only.
- [M2.D3] `e2e/specs/run.spec.ts`, "a hidden tab pauses the run": failed once in `e2e --all` (upright phone, not one new frame in 5 s, other
  work on the machine), then passed 5 of 5 alone. That load is the cause is a guess, not shown.
