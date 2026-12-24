# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M3.C1] Organisms only stunned by the pulse (not hurt) do not flash (compendium/effects.md#mutations); the hurt ones show `fx_hurt`.
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M2.D4] **M3.A1 (flee, school, divide, organisms absorb each other) changed the seeds' worlds:** `pnpm e2e --all` after it
  (2026-12-24, other projects' e2e on the machine too, 55 min): 272 passed, 10 failed. The feedback run (effects spec, seed `SEED`) no
  longer dies in the den in 360 s on any screen, the phone alone too: its predator must be found again (another seed or den, or
  waiting where it hunts now). Also: the mutations' run's effects (desktop), the win run's "no food left" (desktop; fixed in M3.A7), the crossing
  "run ended (goal)" before `swimTo` saw it (swim, tablet), the hunter's arrow not seen in 240 s (hud, small): each to look at
  alone after the feedback run. The run before M3.A1 (41 min): 275 passed, 7 failed, all waits under load, since lengthened
  (2026-12-24: the keys let go in the page, the thumb lifts early, starts wait 60 s; `run`, `life`, `swim` pass alone).
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1. One more way, seen in M3.A7: `swim` puts its thumb down before it looks
  for an open offer, on the middle card of an upright phone; a second swim then takes it. The run spec avoids it, the driver still does it.
- [M2.D4] With M3.A1's rules 12 and the bite on purpose merged, the mutations' run passed 2 of 6 (phone, busy machine; not measured without M3.A1).
  It misses `fx_discharge`, mostly `fx_heal` too. One miss traced: bitten at the den, class 3, and still there at the end, so `swimTo(DODGE)` threw
  at once and the loop's `catch` hid why.
- [M2.D4] **`pnpm e2e --all` on a machine shared with other projects' e2e** (2026-12-24, after M3.A1 and M3.D3): 291 passed, 3 failed
  (37 min; the three fixed since: the hunter's arrow's swims stopped in silence once a death left no run, the held mouse was half way
  at the first look, a film read a cleared canvas), then 288 passed, 6 failed (52 min, the load heavier): the feedback run (phone,
  card 2's button not seen in 15 s), the hunter's arrow again (phone, 240 s), the win run's `swimTo` out of looks in `feedUntil`
  (sideways, desktop), the crossing (webgl2), the mutations' run (tablet). All pass alone; twice in a row needs a quieter machine.
- [M2.D4] The mutations' run (effects spec, `GROWN_SEED`): 4 of 4 at once on the phone, but on the tablet in the full run the
  predator bit once (round 0, no `fx_discharge`) and never again by its den in five rounds of 60 s: why it leaves a creature it bit
  alone (its rest, the creature's class after healing, or an empty den) is to look at with `window.__game` before more rounds.
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1.
