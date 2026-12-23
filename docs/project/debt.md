# Debt

Detail that does not fit a task card (every open item has one: workflow.md#open-items-go-to-a-card). One line per open issue, deleted
when fixed: `- [<the card that fixes it>] what, where, how bad` (tag `mvp` if the MVP gate must not
ship with it).


- [M3.D2] A run file (`packages/shared/src/schemas/run-file.ts`) keeps no `RunStart`: a run recorded with `?unlock=all` (later, with
  research) replays in `pnpm play` and e2e's `replay` on the bare pool and diverges. Fresh-profile runs are unaffected.
- [M3.C1] Organisms only stunned by the pulse (not hurt) do not flash (compendium/effects.md#mutations); the hurt ones show `fx_hurt`.
- [M5.D2] The three.js chunk is 1,632 kB (443 kB gzipped), over Vite's 1,500 kB warning; it was so before the run came (M0.C3).
- [M5.D2] A run's first frames compile its shaders on screen: the picture stands for 0.5–0.8 s after about 7 steps, on a desktop
  (`/?play=first_pool`, tablet project; the same before and after M0.C4).
- [M2.D4] `pnpm e2e --all` (2026-12-23, a busy machine: another session testing too, 39 min): 272 passed, 10 failed. Fixed since: the
  mutations' run (small, desktop, webgl2) now takes a bite on purpose and dodges while the predator hunts again (effects spec on four
  screens twice: 40 passed); the feedback run waits 240 s for the predator (webgl2 steps slower); feeding retries food passed over
  (choice "no food left", small); the driver waits 15 s for the choice (run "Genesis Node", small). Outside the card's touches: `run`
  "the keys swim it from end to end" overshot the goal by 1.53–2.15 u (phone, tablet, desktop: the key comes up late under load);
  "waits in the den dies" timed out at 120 s (webgl2: the same slow steps as the feedback run). Earlier: `run` "a thumb … end to end"
  stopped 5.7 u short, "leaks nothing" no step in 30 s, "swims, turns and stops" filmed 39 of 40; `input` "floating stick" no marker in 5 s.
- [M2.D4] Under load, one tap on a card once took it at once (the e2e driver saw the choice gone after its first tap, about 1 in
  10 offers); the client's choice wants two (`MutationChoice`'s `pick`). Likely the driver: it read a taken card's offer a step late and
  pressed again (fixed in M2.D4); look again before M2.G1.
- [M2.D4] With M3.A1's rules 12 and the bite on purpose merged, the mutations' run passed 2 of 6 (phone, busy machine; not measured without M3.A1).
  It misses `fx_discharge`, mostly `fx_heal` too. One miss traced: bitten at the den, class 3, and still there at the end, so `swimTo(DODGE)` threw
  at once and the loop's `catch` hid why.
