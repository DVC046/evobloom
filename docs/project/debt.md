# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M2.C1] `e2e/specs/choice.spec.ts` fails on the upright phone and WebGL 2: the part taken there draws in 4 calls, over the
  spec's 3; so since M2.B1 (the same at its last commit, seen in M2.B2). The spec or the part's merge must change.
- [M2.C2] On 360 × 640 the choice's title sits under the energy chip (`screenshots/e2e-choice-offer-small.png`, M2.B2; the cards'
  height did not change with the picture).
- [M3.C1] Organisms only stunned by the pulse (not hurt) do not flash (compendium/effects.md#mutations); the hurt ones show `fx_hurt`.
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M2.D3] `pnpm e2e --all` (M2.G0): `run` "evolves twice" failed on the small project, `feedUntil` (e2e/fixtures/driver.ts) swam for a
  food at (8, 18) with no way for a radius of 0.7 and `wayTo` threw; both pass alone (`--repeat-each=2`). Flaky under load only.
- [M2.D3] `pnpm e2e --all` (M2.G0): `effects` failed on the small project with "GameDriver: no run on screen": after the death it waits
  for the effects to end, then reads the log, by when the result (1.6 s) may have taken the run away. Flaky under load only.
- [M2.D3] `e2e/specs/run.spec.ts`, "a hidden tab pauses the run": failed once in `e2e --all` (upright phone, not one new frame in 5 s, other
  work on the machine), then passed 5 of 5 alone. That load is the cause is a guess, not shown.
