# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).

- [M5.B2] A spore drifter goes from its flat `burst` pose back to `drift` in one frame when its cloud ends (apps/client/src/game/organisms/states.ts): a pop, small; a regrowing clip or an eased return would fix it.

- [M5.A2] With every role in the pool (M3.A2) Arc Wake cuts a hunted greedy player's bites by 6 % only (0.53 → 0.50 a minute), on the edge of
  `hunted.slow.test.ts`'s 5 %: fewer hunters reach it now. The random player is unhurt for 20 s in 79.5 % of seeds (93.5 % before), drifters mostly (balance.md).
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4). On a generated pool's build, 2026-12-24 (M3.D1): two frames of 0.8 and
  1.7–1.8 s after the files are in, a run smooth 3.1–3.6 s after Play (performance.md#opening-a-run).
- [M2.G1] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver (fixed in M2.D4: a late read, a thumb down on an
  open offer; a first press lost under load is now pressed again); look again before M2.G1.
- [M4.D3] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1. One more way, seen in M3.A7: `swim` puts its thumb down before it looks
  for an open offer, on the middle card of an upright phone; a second swim then takes it. The run spec avoids it, the driver still does it.
- [M4.D3] **`pnpm e2e --all` on a machine shared with other projects' e2e** (2026-12-24, after M3.A1 and M3.D3): 291 passed, 3 failed
  (37 min; the three fixed since: the hunter's arrow's swims stopped in silence once a death left no run, the held mouse was half way
  at the first look, a film read a cleared canvas), then 288 passed, 6 failed (52 min, the load heavier): the feedback run (phone,
  card 2's button not seen in 15 s), the hunter's arrow again (phone, 240 s), the win run's `swimTo` out of looks in `feedUntil`
  (sideways, desktop; `feedUntil` changed in M3.A7 since), the crossing (webgl2), the mutations' run (tablet). All pass alone; twice in a row needs a quieter machine.
- [M4.D3] The mutations' run (effects spec, `GROWN_SEED`): 4 of 4 at once on the phone, but on the tablet in the full run the
  predator bit once (round 0, no `fx_discharge`) and never again by its den in five rounds of 60 s: why it leaves a creature it bit
  alone (its rest, the creature's class after healing, or an empty den) is to look at with `window.__game` before more rounds.
- [M4.D3] With M3.A1's rules 12 and the bite on purpose merged, the mutations' run passed 2 of 6 (phone, busy machine; not measured without M3.A1).
  It misses `fx_discharge`, mostly `fx_heal` too. One miss traced: bitten at the den, class 3, and still there at the end, so `swimTo(DODGE)` threw
  at once and the loop's `catch` hid why.
- [M4.D3] The hunter's arrow (hud spec, phone) was again not seen in 240 s in a whole `pnpm e2e` (2026-12-24, M3.A7: 49 passed, 1 failed); alone it
  passed in 19 s. Cause not looked for.
- [M4.D3] No screenshot yet of the migration's or the surge's tint (only the bloom's, seed 29); `pnpm e2e effects -g "event tints"` takes a seed that starts them.
- [M4.D3] `pnpm e2e --all` (2026-12-24, M4.G0): 359 passed, 1 failed in 44 min: the den run on sideways (`run.spec.ts`, "dies to the predator") was
  not killed in 240 s; alone it passed in 48 s. `pnpm check`'s slow tier: the board's two-clones test (a wait closes) timed out at 30 s; alone 4 of 4 in 22 s.
- [M5.B2] The caustics' pale streaks cover the whole pool even at rest and read busy beside the food on the small phone (`e2e-pools-fed-small.png`, M4.G0).
- [M5.B2] `fx_discovery` plays its ring and rays at a rare find (M4.A1), but not the short label its Compendium entry names (compendium/effects.md#rare-discovery-fx_discovery): a text key over the scene, through the HUD.
- [M5.B2] On a phone on its side the banner of an event going on lies over the middle card of the mutation choice and hides its rarity (`e2e-choice-synergy-offer-sideways.png`, M4.A4); it could wait while an offer is open.
