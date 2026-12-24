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
