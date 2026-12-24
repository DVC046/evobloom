# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M5.A2] With every role in the pool (M3.A2) Arc Wake cuts a hunted greedy player's bites by 6 % only (0.53 → 0.50 a minute), on the edge of
  `hunted.slow.test.ts`'s 5 %: fewer hunters reach it now. The random player is unhurt for 20 s in 79.5 % of seeds (93.5 % before), drifters mostly (balance.md).
- [M3.C1] Organisms only stunned by the pulse (not hurt) do not flash (compendium/effects.md#mutations); the hurt ones show `fx_hurt`.
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M2.G1] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver (fixed in M2.D4: a late read, a thumb down on an
  open offer; a first press lost under load is now pressed again); look again before M2.G1.
- [M2.D5] The mutations' run (effects spec, seed 51) grows the creature to the predator's class (4) by its first or second bite on purpose on
  small, sideways and WebGL 2 (`fixme` there), once on the phone and the tablet too with a dodge off the home at (20, 5): a creature as big is no
  prey to it, so no `fx_heal`, no `fx_discharge`. Fed to three mutations it is class 3; it swallows what lives by the den on each round.
- [M2.D5] The hunter's arrow (hud spec, small; phone in M3.A7's `pnpm e2e`) not seen in 240 s: what the creature swims through feeds it past
  class 1, and the hunters (class 2) hunt only smaller prey. The spec now starts a new run once it has grown (M2.D4); not yet seen in a full run.
- [M2.D5] The won run (run spec, small, `pnpm e2e --all` of 2026-12-24 after M3.A2): `feedUntil: no food left to swim for`; it passed in the run before.
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1. One more way, seen in M3.A7: `swim` puts its thumb down before it looks
  for an open offer, on the middle card of an upright phone; a second swim then takes it. The run spec avoids it, the driver still does it.
- [M2.D4] **`pnpm e2e --all` on a machine shared with other projects' e2e** (2026-12-24, after M3.A1 and M3.D3): 291 passed, 3 failed
  (37 min; the three fixed since: the hunter's arrow's swims stopped in silence once a death left no run, the held mouse was half way
  at the first look, a film read a cleared canvas), then 288 passed, 6 failed (52 min, the load heavier): the feedback run (phone,
  card 2's button not seen in 15 s), the hunter's arrow again (phone, 240 s), the win run's `swimTo` out of looks in `feedUntil`
  (sideways, desktop; `feedUntil` changed in M3.A7 since), the crossing (webgl2), the mutations' run (tablet). All pass alone; twice in a row needs a quieter machine.
- [M2.D4] The mutations' run (effects spec, `GROWN_SEED`): 4 of 4 at once on the phone, but on the tablet in the full run the
  predator bit once (round 0, no `fx_discharge`) and never again by its den in five rounds of 60 s: why it leaves a creature it bit
  alone (its rest, the creature's class after healing, or an empty den) is to look at with `window.__game` before more rounds.
- [M2.D4] With M3.A1's rules 12 and the bite on purpose merged, the mutations' run passed 2 of 6 (phone, busy machine; not measured without M3.A1).
  It misses `fx_discharge`, mostly `fx_heal` too. One miss traced: bitten at the den, class 3, and still there at the end, so `swimTo(DODGE)` threw
  at once and the loop's `catch` hid why.
- [M2.D4] The hunter's arrow (hud spec, phone) was again not seen in 240 s in a whole `pnpm e2e` (2026-12-24, M3.A7: 49 passed, 1 failed); alone it
  passed in 19 s. Cause not looked for.
- [M3.D1] The living pool's step costs 122–132 of the yardstick against a `usual` of 91 and a limit of 136.5 (`cost.slow.test.ts`, 2026-12-24): the same before and
  after M3.A3, so older. Find what made it dearer, or set a new `usual`, before a busy machine turns it red.
- [M3.B3] No screenshot yet of the migration's or the surge's tint (only the bloom's, seed 29); `pnpm e2e effects -g "event tints"` takes a seed that starts them.
- [M4.A1] `fx_discovery` (compendium/effects.md) is built, but nothing starts it: the `discovered` event does not exist yet, so the cue is still to add in `cues.ts`.
